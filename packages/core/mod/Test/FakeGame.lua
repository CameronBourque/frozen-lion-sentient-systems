-- Fake game: docs/rules/testing.md

local Helpers = require("Helpers")

local FakeGame = {}

local features, playerHooks, cityHooks, unitHooks = {}, {}, {}, {}

-- install(env, world, ctx) runs after the shared rows, before the players.
function FakeGame.Register(name, install)
	for _, feature in ipairs(features) do
		assert(feature.name ~= name, "feature registered twice: " .. name)
	end

	features[#features + 1] = { name = name, install = install }
end

-- Members() and FindID(id), as the game's city and unit lists have.
local function List(items)
	return {
		Members = function()
			return ipairs(items)
		end,
		FindID = function(_, id)
			for _, item in ipairs(items) do
				if item.GetID() == id then
					return item
				end
			end
		end,
		GetCount = function()
			return #items
		end,
	}
end

local MAP_WIDTH = 100

-- As Map.GetPlot(x, y):GetIndex().
local function PlotIndex(x, y)
	return y * MAP_WIDTH + x
end

local YIELD_ROWS = {
	YIELD_FOOD = { Index = 0 },
	YIELD_PRODUCTION = { Index = 1 },
	YIELD_GOLD = { Index = 2 },
	YIELD_SCIENCE = { Index = 3 },
	YIELD_CULTURE = { Index = 4 },
	YIELD_FAITH = { Index = 5 },
}

local YIELD_TYPES = { FOOD = 0, PRODUCTION = 1, GOLD = 2, SCIENCE = 3, CULTURE = 4, FAITH = 5 }

local YIELD_NAMES = { [0] = "FOOD", "PRODUCTION", "GOLD", "SCIENCE", "CULTURE", "FAITH" }

-- Built once for each city, since several features read it.
local layouts = setmetatable({}, { __mode = "k" })

local function CityLayout(data, indexes)
	if layouts[data] == nil then
		local layout = { placed = {}, buildings = {}, buildingsAt = {} }

		for _, district in ipairs(data.districts or {}) do
			local plotIndex = PlotIndex(district.x, district.y)

			layout.buildingsAt[plotIndex] = {}

			for _, building in ipairs(district.buildings or {}) do
				local index = indexes[building.type]

				layout.buildings[index] = building
				layout.buildingsAt[plotIndex][#layout.buildingsAt[plotIndex] + 1] = index
			end

			layout.placed[indexes[district.type]] = district
		end

		layouts[data] = layout
	end

	return layouts[data]
end

-- The features add the rest with OnCity.
local function BuildCity(data, hashes, indexes, ownerID)
	return {
		GetOwner = function()
			return ownerID
		end,
		GetDistrictID = function()
			return data.id
		end,
		GetID = function()
			return data.id
		end,
		GetName = function()
			return data.name or "LOC_CITY_NAME_UNNAMED"
		end,
		GetX = function()
			return data.x or 0
		end,
		GetY = function()
			return data.y or 0
		end,
		GetPopulation = function()
			return data.population or 1
		end,
	}
end

local function City(data, hashes, indexes, ownerID)
	local city = BuildCity(data, hashes, indexes, ownerID)

	for _, hook in ipairs(cityHooks) do
		hook(city, data, ownerID)
	end

	return city
end

-- FakeGame/Units.lua adds the rest with OnUnit.
local function Unit(data, indexes, ownerID)
	local unit = {
		GetID = function()
			return data.id
		end,
		GetOwner = function()
			return ownerID
		end,
		GetType = function()
			return indexes[data.type]
		end,
		GetUnitType = function()
			return indexes[data.type]
		end,
		GetX = function()
			return data.x
		end,
		GetY = function()
			return data.y
		end,
	}

	for _, hook in ipairs(unitHooks) do
		hook(unit, data)
	end

	return unit
end

-- The features add the rest with OnPlayer.
local function BuildPlayer(id, data, hashes, indexes)
	local cities, units = {}, {}

	for i, city in ipairs(data.cities or {}) do
		cities[i] = City(city, hashes, indexes, id)
	end

	for i, unit in ipairs(data.units or {}) do
		units[i] = Unit(unit, indexes, id)
	end

	return {
		GetID = function()
			return id
		end,
		GetCities = function()
			local list = List(cities)

			function list.GetCapitalCity()
				for _, city in ipairs(cities) do
					if city.IsCapital() then
						return city
					end
				end
			end

			return list
		end,
		GetUnits = function()
			return List(units)
		end,
		GetDistricts = function()
			return {
				FindID = function(_, districtID)
					for _, city in ipairs(cities) do
						if city.GetDistrictID() == districtID then
							return city.center
						end
					end
				end,
			}
		end,
	}
end

local function Player(id, data, hashes, indexes)
	local player = BuildPlayer(id, data, hashes, indexes)

	for _, hook in ipairs(playerHooks) do
		hook(player, data, id)
	end

	return player
end

-- Locale.Lookup returns a key with no text in world.text as it is.
function FakeGame.Install(env, world)
	env.Events = Helpers.EventTable()
	playerHooks, cityHooks, unitHooks, layouts = {}, {}, {}, setmetatable({}, { __mode = "k" })

	local hashes, indexes = {}, {}
	local count = 0
	-- FakeGame/Plots.lua fills it.
	local plots = {}

	-- By type or by index, as the game's table does.
	local yieldInfo = {}

	for name, row in pairs(YIELD_ROWS) do
		yieldInfo[name] = { Index = row.Index, YieldType = name }
		yieldInfo[row.Index] = yieldInfo[name]
	end

	env.GameInfo = {
		Types = {},
		Districts = {},
		Projects = {},
		Yields = yieldInfo,
		Buildings = {},
		Units = {},
		GreatWorks = {},
		UnitPromotions = {},
		UnitAbilities = {},
		Terrains = {},
		Features = {},
		Resources = {},
		Improvements = {},
		Routes = {},
		Leaders = {},
		LeaderTraits = {},
		Traits = {},
	}
	-- By type name, and callable to list rows in index order, as the game.
	local function TypedRows(rows, column)
		return setmetatable(rows, {
			__index = function(_, key)
				if type(key) == "string" then
					for index = 0, #rows do
						local row = rawget(rows, index)

						if row ~= nil and row[column] == key then
							return row
						end
					end
				end
			end,
			__call = function()
				local index = -1

				return function()
					index = index + 1

					return rows[index]
				end
			end,
		})
	end

	for name, column in pairs({
		Units = "UnitType",
		GreatWorks = "GreatWorkType",
		Buildings = "BuildingType",
		Districts = "DistrictType",
		Projects = "ProjectType",
		Resources = "ResourceType",
	}) do
		TypedRows(env.GameInfo[name], column)
	end
	env.YieldTypes = YIELD_TYPES

	local function AddRow(tableName, column, typeName)
		if indexes[typeName] == nil then
			local index = #env.GameInfo[tableName] + (env.GameInfo[tableName][0] and 1 or 0)
			local row = { Index = index }

			row[column] = typeName
			env.GameInfo[tableName][index] = row
			indexes[typeName] = index
		end
	end

	-- As GameInfo.Government_SlotCounts() is.
	local function Callable(rows)
		return setmetatable(rows, {
			__call = function()
				local i = 0

				return function()
					i = i + 1

					return rows[i]
				end
			end,
		})
	end

	-- NextHash gives a type its hash once; OnPlayer and OnCity add calls.
	local ctx = {
		hashes = hashes,
		indexes = indexes,
		plots = plots,
		AddRow = AddRow,
		NextHash = function(base, typeName)
			if hashes[typeName] == nil then
				count = count + 1
				hashes[typeName] = base + count
			end

			return hashes[typeName]
		end,
		TypedRows = TypedRows,
		Callable = Callable,
		List = List,
		Layout = function(data)
			return CityLayout(data, indexes)
		end,
		PlotIndex = PlotIndex,
		MAP_WIDTH = MAP_WIDTH,
		YIELD_TYPES = YIELD_TYPES,
		YIELD_NAMES = YIELD_NAMES,
		OnPlayer = function(hook)
			playerHooks[#playerHooks + 1] = hook
		end,
		OnUnit = function(hook)
			unitHooks[#unitHooks + 1] = hook
		end,
		OnCity = function(hook)
			cityHooks[#cityHooks + 1] = hook
		end,
	}

	env.Game = env.Game or {}

	for _, feature in ipairs(features) do
		feature.install(env, world, ctx)
	end

	env.Players = {}
	env.PlayerConfigurations = {}

	for id, data in pairs(world.players or {}) do
		env.Players[id] = Player(id, data, hashes, indexes)
	end
end

-- In the order Install runs them.
FakeGame.Register("Resources", require("FakeGame/Resources"))
FakeGame.Register("Plots", require("FakeGame/Plots"))
FakeGame.Register("Rivals", require("FakeGame/Rivals"))
FakeGame.Register("TopBar", require("FakeGame/TopBar"))
FakeGame.Register("Stores", require("FakeGame/Stores"))
FakeGame.Register("Players", require("FakeGame/Players"))
FakeGame.Register("Locale", require("FakeGame/Locale"))
FakeGame.Register("Capabilities", require("FakeGame/Capabilities"))
FakeGame.Register("CityCommands", require("FakeGame/CityCommands"))
FakeGame.Register("CityDistricts", require("FakeGame/CityDistricts"))
FakeGame.Register("CityBuildings", require("FakeGame/CityBuildings"))
FakeGame.Register("GreatWorks", require("FakeGame/GreatWorks"))
FakeGame.Register("CityGrowth", require("FakeGame/CityGrowth"))
FakeGame.Register("CityYields", require("FakeGame/CityYields"))
FakeGame.Register("CityPower", require("FakeGame/CityPower"))
FakeGame.Register("Units", require("FakeGame/Units"))
FakeGame.Register("UnitMoves", require("FakeGame/UnitMoves"))
FakeGame.Register("UnitOrders", require("FakeGame/UnitOrders"))
FakeGame.Register("Blockers", require("FakeGame/Blockers"))
FakeGame.Register("EndTurn", require("FakeGame/EndTurn"))
FakeGame.Register("Deals", require("FakeGame/Deals"))
FakeGame.Register("Emergencies", require("FakeGame/Emergencies"))
FakeGame.Register("WorldCongress", require("FakeGame/WorldCongress"))
FakeGame.Register("Eras", require("FakeGame/Eras"))
FakeGame.Register("Dedications", require("FakeGame/Dedications"))
FakeGame.Register("Governors", require("FakeGame/Governors"))
FakeGame.Register("Religion", require("FakeGame/Religion"))
FakeGame.Register("GreatPeople", require("FakeGame/GreatPeople"))
FakeGame.Register("Envoys", require("FakeGame/Envoys"))
FakeGame.Register("Spies", require("FakeGame/Spies"))
FakeGame.Register("Artifacts", require("FakeGame/Artifacts"))
FakeGame.Register("CityFate", require("FakeGame/CityFate"))
FakeGame.Register("Trade", require("FakeGame/Trade"))
FakeGame.Register("SpyMissions", require("FakeGame/SpyMissions"))
FakeGame.Register("Espionage", require("FakeGame/Espionage"))
FakeGame.Register("PlayerOperations", require("FakeGame/PlayerOperations"))
FakeGame.Register("Research", require("FakeGame/Research"))
FakeGame.Register("Governments", require("FakeGame/Governments"))
FakeGame.Register("Production", require("FakeGame/Production"))
FakeGame.Register("Purchases", require("FakeGame/Purchases"))
FakeGame.Register("Placement", require("FakeGame/Placement"))
FakeGame.Register("Income", require("FakeGame/Income"))
FakeGame.Register("Tourism", require("FakeGame/Tourism"))
FakeGame.Register("RockBands", require("FakeGame/RockBands"))
FakeGame.Register("Maintenance", require("FakeGame/Maintenance"))
FakeGame.Register("Diplomacy", require("FakeGame/Diplomacy"))
FakeGame.Register("Proposals", require("FakeGame/Proposals"))
FakeGame.Register("WarBans", require("FakeGame/WarBans"))
FakeGame.Register("Sessions", require("FakeGame/Sessions"))
FakeGame.Register("Scoreboard", require("FakeGame/Scoreboard"))
FakeGame.Register("Victories", require("FakeGame/Victories"))
FakeGame.Register("Attacks", require("FakeGame/Attacks"))
FakeGame.Register("TileOrders", require("FakeGame/TileOrders"))
FakeGame.Register("WmdLaunchers", require("FakeGame/WmdLaunchers"))
FakeGame.Register("Civilopedia", require("FakeGame/Civilopedia"))
FakeGame.Register("GoodyHuts", require("FakeGame/GoodyHuts"))

return FakeGame
