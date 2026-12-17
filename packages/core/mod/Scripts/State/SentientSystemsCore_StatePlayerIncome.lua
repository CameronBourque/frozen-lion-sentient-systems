-- Income, as the Yields report: docs/findings/state/reports/yields.md

-- Matched by English label, since the text keys return empty text.
local COMMON_SOURCES = {
	{ key = "cities", label = "Cities" },
	{ key = "beliefs", label = "Beliefs" },
	{ key = "envoys", label = "Envoys" },
	{ key = "suzerain", label = "city-states you are Suzerain of" },
	{ key = "other", label = "Other" },
}

-- Culture's and science's alliance lines are percentages, so left out.
local YIELDS = {
	{
		key = "gold",
		extra = {
			{ key = "deals", label = "Deals" },
			{ key = "interest", label = "interest on treasury (up to 1000)" },
			{ key = "nationalParks", label = "National Parks" },
		},
	},
	{
		key = "faith",
		extra = {
			{ key = "founders", label = "peaceful religion founders" },
			{ key = "alliances", label = "Religious Alliances" },
			{ key = "greatPeople", label = "excess Great Person points" },
		},
	},
	{ key = "science", extra = {} },
	{ key = "culture", extra = {} },
}

-- A tooltip's lines are rounded to a tenth.
local MIN_REMAINDER = 0.5

local function Escape(text)
	return (text:gsub("[" .. SENTIENTSYSTEMS_CHARS.magic .. "]", "%%%0"))
end

local function ReadSource(lines, label)
	local pattern = "^([%+%-]?[" .. SENTIENTSYSTEMS_CHARS.digit .. "%.,]+) from " .. Escape(label) .. "$"

	for _, line in ipairs(lines) do
		local text = line:match(pattern)

		if text ~= nil then
			return tonumber((text:gsub(",", "")))
		end
	end

	return nil
end

-- As GetGoldTooltip in ToolTipHelper_PlayerYields.lua.
local function GetYield(yield, total, tooltip)
	local lines = SentientSystems_GetTooltipLines(tooltip)
	local result = { total = SentientSystems_RoundDown(total, 1) }
	local found = 0

	for _, list in ipairs({ COMMON_SOURCES, yield.extra }) do
		for _, source in ipairs(list) do
			local amount = ReadSource(lines, source.label)

			if amount ~= nil and amount ~= 0 then
				result[source.key] = amount
				found = found + amount
			end
		end
	end

	local remainder = total - found

	if math.abs(remainder) >= MIN_REMAINDER then
		result.other = SentientSystems_Round((result.other or 0) + remainder, 1)
	end

	return result
end

local CITY_YIELDS = {
	{ key = "food", type = "YIELD_FOOD" },
	{ key = "production", type = "YIELD_PRODUCTION" },
	{ key = "gold", type = "YIELD_GOLD" },
	{ key = "science", type = "YIELD_SCIENCE" },
	{ key = "culture", type = "YIELD_CULTURE" },
	{ key = "faith", type = "YIELD_FAITH" },
}

local function CollectYields(read)
	local yields, found = {}, false

	for _, yield in ipairs(CITY_YIELDS) do
		local amount = SentientSystems_Round(read(yield.type), 1)

		if amount ~= 0 then
			yields[yield.key] = amount
			found = true
		end
	end

	return found and yields or nil
end

local function AddSource(sources, row)
	if row.yields ~= nil or row.upkeep ~= nil then
		sources[#sources + 1] = row
	end
end

local function Reader(amounts)
	return function(yieldType)
		return amounts[yieldType] or 0
	end
end

-- The game's building cost call returns 0, so read the row's Maintenance.
local function GetUpkeep(cost, pillaged)
	return cost > 0 and not pillaged and cost or nil
end

-- As GetGreatWorksForCity in Civ6Common.lua.
local function GetGreatWorkRows(buildings, index)
	local rows = {}

	for slot = 0, buildings:GetNumGreatWorkSlots(index) - 1 do
		local work = buildings:GetGreatWorkInSlot(index, slot)

		if work ~= -1 then
			local row = GameInfo.GreatWorks[buildings:GetGreatWorkTypeFromIndex(work)]
			local amounts = {}

			for change in GameInfo.GreatWork_YieldChanges() do
				if change.GreatWorkType == row.GreatWorkType then
					amounts[change.YieldType] = change.YieldChange
				end
			end

			rows[#rows + 1] = { kind = "greatWork", name = Locale.Lookup(row.Name), type = row.GreatWorkType, yields = CollectYields(Reader(amounts)) }
		end
	end

	return rows
end

-- As GetCityData in CitySupport.lua.
local function AddBuildingRows(city, plotIndex, sources, wonders)
	local buildings = city:GetBuildings()
	local upkeep = 0

	for _, index in ipairs(buildings:GetBuildingsAtLocation(plotIndex)) do
		if buildings:HasBuilding(index) then
			local row = GameInfo.Buildings[index]
			local cost = GetUpkeep(row.Maintenance, buildings:IsPillaged(index))
			local target = row.IsWonder and wonders or sources

			AddSource(target, {
				kind = row.IsWonder and "wonder" or "building",
				name = Locale.Lookup(row.Name),
				type = row.BuildingType,
				yields = CollectYields(function(yieldType)
					return city:GetBuildingYield(index, yieldType)
				end),
				upkeep = cost,
			})

			for _, work in ipairs(GetGreatWorkRows(buildings, index)) do
				AddSource(target, work)
			end

			upkeep = upkeep + (cost or 0)
		end
	end

	return upkeep
end

local function AddDistrictRows(city, sources, wonders)
	local upkeep = 0

	for _, district in city:GetDistricts():Members() do
		local row = GameInfo.Districts[district:GetType()]
		local cost = GetUpkeep(row.Maintenance, not district:IsComplete() or district:IsPillaged())

		if row.DistrictType ~= "DISTRICT_WONDER" then
			AddSource(sources, {
				kind = "district",
				name = Locale.Lookup(row.Name),
				type = row.DistrictType,
				yields = CollectYields(function(yieldType)
					return district:GetYield(GameInfo.Yields[yieldType].Index)
				end),
				upkeep = cost,
			})
			AddSource(sources, {
				kind = "adjacency",
				name = Locale.Lookup("LOC_HUD_REPORTS_ADJACENCY_BONUS"),
				yields = CollectYields(function(yieldType)
					return district:GetAdjacencyYield(GameInfo.Yields[yieldType].Index)
				end),
			})
		end

		upkeep = upkeep + (cost or 0)
			+ AddBuildingRows(city, Map.GetPlot(district:GetX(), district:GetY()):GetIndex(), sources, wonders)
	end

	return upkeep
end

-- As ViewYieldsPage in ReportScreen.lua.
local function AddRouteRows(city, sources)
	for _, route in ipairs(city:GetTrade():GetOutgoingRoutes()) do
		local amounts = {}

		for _, yield in ipairs(route.OriginYields or {}) do
			amounts[GameInfo.Yields[yield.YieldIndex].YieldType] = yield.Amount
		end

		local destination = Players[route.DestinationCityPlayer]:GetCities():FindID(route.DestinationCityID)

		AddSource(sources, {
			kind = "route",
			name = Locale.Lookup(destination:GetName()),
			city = { owner = route.DestinationCityPlayer, id = route.DestinationCityID },
			yields = CollectYields(Reader(amounts)),
		})
	end
end

-- As GetWorkedTileYieldData in ReportScreen.lua.
local function GetTileYields(player, city)
	local amounts, tourism = {}, 0
	local citizens = city:GetCitizens()
	local culture = player:GetCulture()

	for _, plotID in ipairs(Map.GetCityPlots():GetPurchasedPlots(city)) do
		local plot = Map.GetPlotByIndex(plotID)

		tourism = tourism + culture:GetTourismAt(plotID)

		if citizens:IsPlotWorked(plot:GetX(), plot:GetY()) then
			for _, yield in ipairs(CITY_YIELDS) do
				amounts[yield.type] = (amounts[yield.type] or 0) + plot:GetYield(GameInfo.Yields[yield.type].Index)
			end
		end
	end

	return amounts, tourism
end

-- The happiness status that gives no yield, which is content.
local CONTENT = 4

-- As ViewYieldsPage in ReportScreen.lua.
local function AddTileRows(player, city, sources)
	local amounts, tourism = GetTileYields(player, city)
	local growth = city:GetGrowth()

	AddSource(sources, { kind = "tiles", name = Locale.Lookup("LOC_HUD_REPORTS_WORKED_TILES"), yields = CollectYields(Reader(amounts)) })

	if growth:GetHappiness() ~= CONTENT then
		local percent = math.floor((1 + growth:GetHappinessNonFoodYieldModifier() / 100) * 100 + 0.5) / 100 * 0.1

		AddSource(sources, {
			kind = "amenities",
			name = Locale.Lookup("LOC_HUD_REPORTS_HEADER_AMENITIES"),
			yields = CollectYields(function(yieldType)
				return yieldType ~= "YIELD_FOOD" and (amounts[yieldType] or 0) * percent or 0
			end),
		})
	end

	AddSource(sources, {
		kind = "population",
		name = Locale.Lookup("LOC_HUD_CITY_POPULATION"),
		yields = CollectYields(function(yieldType)
			return yieldType == "YIELD_CULTURE" and city:GetPopulation() * GameInfo.GlobalParameters.CULTURE_PERCENTAGE_YIELD_PER_POP.Value / 100 or 0
		end),
	})

	return tourism
end

local function GetCityIncomes(player)
	local list, total = {}, 0

	for _, city in player:GetCities():Members() do
		local sources, wonders = {}, {}
		local upkeep = AddDistrictRows(city, sources, wonders)

		for _, wonder in ipairs(wonders) do
			sources[#sources + 1] = wonder
		end

		AddRouteRows(city, sources)

		list[#list + 1] = {
			city = { owner = player:GetID(), id = city:GetID() },
			tourism = SentientSystems_Round(AddTileRows(player, city, sources), 1),
			upkeep = upkeep,
			sources = sources,
		}
		total = total + upkeep
	end

	return list, total
end

-- As GetData in ReportScreen.lua.
local function GetUnitCost(unit, discount)
	local row = GameInfo.Units[unit:GetUnitType()]
	local formation = unit:GetMilitaryFormation()
	local cost

	if formation == MilitaryFormationTypes.CORPS_MILITARY_FORMATION then
		cost = UnitManager.GetUnitCorpsMaintenance(row.Hash)
	elseif formation == MilitaryFormationTypes.ARMY_MILITARY_FORMATION then
		cost = UnitManager.GetUnitArmyMaintenance(row.Hash)
	else
		cost = UnitManager.GetUnitMaintenance(row.Hash)
	end

	return math.max(cost > 0 and cost - discount or 0, 0)
end

local function GetFormationName(formation)
	if formation == MilitaryFormationTypes.CORPS_MILITARY_FORMATION then
		return "CORPS"
	elseif formation == MilitaryFormationTypes.ARMY_MILITARY_FORMATION then
		return "ARMY"
	end

	return nil
end

-- The report's own order is arbitrary, so sort by type and formation.
local function GetUnitUpkeep(player, discount)
	local groups, order, total = {}, {}, 0

	for _, unit in player:GetUnits():Members() do
		local cost = GetUnitCost(unit, discount)

		if cost > 0 then
			local row = GameInfo.Units[unit:GetUnitType()]
			local formation = GetFormationName(unit:GetMilitaryFormation())
			local key = row.UnitType .. (formation or "")

			if groups[key] == nil then
				groups[key] = { type = row.UnitType, formation = formation, name = Locale.Lookup(row.Name), count = 0, gold = 0 }
				order[#order + 1] = key
			end

			groups[key].count = groups[key].count + 1
			groups[key].gold = groups[key].gold + cost
			total = total + cost
		end
	end

	table.sort(order)

	local list = {}

	for i, key in ipairs(order) do
		list[i] = groups[key]
	end

	return list, total
end

-- As GetData in ReportScreen.lua.
local function GetDeals(playerID)
	local list, paid = {}, 0

	for i, entry in ipairs(SentientSystems_GetDealItems(playerID, DealItemTypes.GOLD)) do
		list[i] = { player = entry.player, turnsLeft = entry.turnsLeft, gold = entry.amount }

		if entry.amount < 0 then
			paid = paid - entry.amount
		end
	end

	return list, paid
end

local function GetExpenses(treasury, units, deals, cities)
	local total = treasury:GetTotalMaintenance()
	local expenses = { total = total, cities = cities, units = units, deals = deals }
	local remainder = total - cities - units - deals

	if math.abs(remainder) >= MIN_REMAINDER then
		expenses.other = SentientSystems_Round(remainder, 1)
	end

	return expenses
end

function SentientSystems_GetIncomeState(player)
	local treasury = player:GetTreasury()
	local totals = {
		gold = treasury:GetGoldYield(),
		faith = player:GetReligion():GetFaithYield(),
		science = player:GetTechs():GetScienceYield(),
		culture = player:GetCulture():GetCultureYield(),
	}
	local tooltips = {
		gold = treasury:GetGoldYieldToolTip(),
		faith = player:GetReligion():GetFaithYieldToolTip(),
		science = player:GetTechs():GetScienceYieldToolTip(),
		culture = player:GetCulture():GetCultureYieldToolTip(),
	}
	local income = {}

	for _, yield in ipairs(YIELDS) do
		income[yield.key] = GetYield(yield, totals[yield.key], tooltips[yield.key])
	end

	local unitUpkeep, unitTotal = GetUnitUpkeep(player, treasury:GetMaintDiscountPerUnit())
	local deals, paid = GetDeals(player:GetID())

	local cities, cityUpkeep = GetCityIncomes(player)

	income.cities = cities
	income.expenses = GetExpenses(treasury, unitTotal, paid, cityUpkeep)
	income.unitUpkeep = unitUpkeep
	income.deals = deals

	return income
end
