-- Purchases, as ProductionPanel.lua: docs/findings/choices/purchases.md

SentientSystems_Include("SentientSystemsCore_Placement")

-- Some gold items can be bought with faith, as with a policy.
SENTIENTSYSTEMS_PURCHASE_YIELDS = {
	gold = {
		yield = "YIELD_GOLD",
		store = function(player)
			return player:GetTreasury()
		end,
		cantAffordKey = "LOC_BUILDING_INSUFFICIENT_FUNDS",
		triesUnit = function(row)
			return row.PurchaseYield == "YIELD_GOLD"
		end,
		triesBuilding = function(row)
			return row.PurchaseYield == "YIELD_GOLD"
		end,
	},
	faith = {
		yield = "YIELD_FAITH",
		store = function(player)
			return player:GetReligion()
		end,
		cantAffordKey = "LOC_BUILDING_INSUFFICIENT_FAITH",
		triesUnit = function(row, city)
			return row.PurchaseYield == "YIELD_FAITH" or city:GetGold():IsUnitFaithPurchaseEnabled(row.Hash)
		end,
		triesBuilding = function(row, city)
			return row.PurchaseYield == "YIELD_FAITH" or city:GetGold():IsBuildingFaithPurchaseEnabled(row.Hash)
		end,
	},
}

-- The game gives no reason when the player can't afford it.
local function PurchaseOption(city, purchase, params, hash, formation)
	local yieldIndex = GameInfo.Yields[purchase.yield].Index
	local cityGold = city:GetGold()
	local store = purchase.store(Players[city:GetOwner()])
	local canStart, results = CityManager.CanStartCommand(city, CityCommandTypes.PURCHASE, false, params, true)
	local option, canAfford

	if formation == nil then
		option = { cost = cityGold:GetPurchaseCost(yieldIndex, hash) }
		canAfford = store:CanAfford(city:GetID(), hash)
	else
		option = { cost = cityGold:GetPurchaseCost(yieldIndex, hash, formation) }
		canAfford = store:CanAfford(city:GetID(), hash, formation)
	end

	if not canStart or not canAfford then
		option.blocked = SentientSystems_GetFailureReasons(results, CityCommandResults.FAILURE_REASONS)

		if not canAfford then
			option.blocked[#option.blocked + 1] = SentientSystems_LookupText(purchase.cantAffordKey)
		end
	end

	return option, results
end

local function PurchaseParams(param, hash, purchase)
	local params = {}

	params[param] = hash
	params[CityCommandTypes.PARAM_YIELD_TYPE] = GameInfo.Yields[purchase.yield].Index

	return params
end

local function IsListed(city, params)
	return CityManager.CanStartCommand(city, CityCommandTypes.PURCHASE, true, params, false)
end

-- As ComposeUnitForPurchase.
local function GetUnitPurchases(city, purchase)
	local units = {}

	for row in GameInfo.Units() do
		local params = PurchaseParams(CityCommandTypes.PARAM_UNIT_TYPE, row.Hash, purchase)

		if purchase.triesUnit(row, city) and IsListed(city, params) then
			local option, results = PurchaseOption(city, purchase, params, row.Hash)

			option.type = row.UnitType

			for key, formation in pairs({ corps = "CORPS_MILITARY_FORMATION", army = "ARMY_MILITARY_FORMATION" }) do
				local canTrain = results ~= nil and results[CityOperationResults["CAN_TRAIN_" .. key:upper()]]

				if canTrain then
					local formationParams = PurchaseParams(CityCommandTypes.PARAM_UNIT_TYPE, row.Hash, purchase)

					formationParams[CityCommandTypes.PARAM_MILITARY_FORMATION_TYPE] = MilitaryFormationTypes[formation]
					option[key] = PurchaseOption(city, purchase, formationParams, row.Hash, MilitaryFormationTypes[formation])
				end
			end

			units[#units + 1] = option
		end
	end

	return units
end

local function GetPurchases(city, purchase, rows, param, column, tries)
	local options = {}

	for row in rows() do
		local params = PurchaseParams(param, row.Hash, purchase)

		if tries(row) and IsListed(city, params) then
			local option = PurchaseOption(city, purchase, params, row.Hash)

			option.type = row[column]
			options[#options + 1] = option
		end
	end

	return options
end

-- Takes the gold still needed, as ShowPurchases in PlotInfo.lua.
SENTIENTSYSTEMS_NEED_MORE_GOLD_KEY = "LOC_PLOTINFO_YOU_NEED_MORE_GOLD_TO_PURCHASE"

-- As ShowPurchases in PlotInfo.lua.
local function GetTilePurchases(city)
	local gold = Players[city:GetOwner()]:GetTreasury():GetGoldBalance()
	local cityGold = city:GetGold()
	local tiles = {}

	for _, plotIndex in ipairs(SentientSystems_GetPurchasablePlots(city)) do
		local plot = Map.GetPlotByIndex(plotIndex)
		local cost = cityGold:GetPlotPurchaseCost(plotIndex)
		local tile = SentientSystems_GetPosition(plot)

		tile.cost = cost

		if cost > gold then
			tile.blocked = { SentientSystems_LookupText(SENTIENTSYSTEMS_NEED_MORE_GOLD_KEY, cost - math.floor(gold)) }
		end

		tiles[#tiles + 1] = tile
	end

	return tiles
end

-- Tiles are under gold, the only yield that buys them.
function SentientSystems_GetPurchaseChoices(player, cityID)
	local purchases = {}

	for _, city in SentientSystems_GetChosenCities(player, cityID) do
		local entry = { city = city:GetID(), name = Locale.Lookup(city:GetName()) }

		for key, purchase in pairs(SENTIENTSYSTEMS_PURCHASE_YIELDS) do
			entry[key] = {
				units = GetUnitPurchases(city, purchase),
				buildings = GetPurchases(city, purchase, GameInfo.Buildings, CityCommandTypes.PARAM_BUILDING_TYPE, "BuildingType", function(row)
					return purchase.triesBuilding(row, city)
				end),
				districts = GetPurchases(city, purchase, GameInfo.Districts, CityCommandTypes.PARAM_DISTRICT_TYPE, "DistrictType", function()
					return true
				end),
			}
		end

		entry.gold.tiles = GetTilePurchases(city)
		purchases[#purchases + 1] = entry
	end

	return purchases
end
