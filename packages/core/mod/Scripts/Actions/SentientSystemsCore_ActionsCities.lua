-- City actions: docs/design/core/mod/actions/cities.md

SentientSystems_Include("SentientSystemsCore_Placement")
SentientSystems_Include("SentientSystemsCore_ChoicesPurchases")

-- As BuildUnit, BuildBuilding, ZoneDistrict, AdvanceProject in ProductionPanel.
local function FindProductionItem(item)
	if type(item) ~= "string" then
		return nil
	end

	local unit = GameInfo.Units[item]

	if unit then
		return unit, CityOperationTypes.PARAM_UNIT_TYPE, false
	end

	local building = GameInfo.Buildings[item]

	if building then
		return building, CityOperationTypes.PARAM_BUILDING_TYPE, building.RequiresPlacement
	end

	local district = GameInfo.Districts[item]

	if district then
		return district, CityOperationTypes.PARAM_DISTRICT_TYPE, district.RequiresPlacement
	end

	local project = GameInfo.Projects[item]

	if project then
		return project, CityOperationTypes.PARAM_PROJECT_TYPE, false
	end

	return nil
end

local function GetNotItemReason(item, choice)
	return tostring(item) .. " isn't a unit, building, district, wonder, or project. Use the type of an option of the " .. choice .. " choice."
end

-- CanProduce takes a unit's standard formation, or another row's hash.
local function GetCheckParams(row, key)
	if key == CityOperationTypes.PARAM_UNIT_TYPE then
		return { UnitType = row.Hash, MilitaryFormationType = MilitaryFormationTypes.STANDARD_MILITARY_FORMATION }
	end

	return row.Hash
end

local function WithReasons(start, reasons)
	if #reasons == 0 then
		return start .. " now."
	end

	return start .. " now: " .. table.concat(reasons, "; ")
end

local function GetProduceFailure(buildQueue, checkParams, item)
	local canProduce, results = buildQueue:CanProduce(checkParams, false, true)

	if canProduce then
		return nil
	end

	return WithReasons("This city can't produce " .. item, SentientSystems_GetFailureReasons(results, CityCommandResults.FAILURE_REASONS))
end

-- Tiles to buy get their own reason, as SentientSystems_GetPlacement says.
local function SetPlacementTile(parameters, city, row, key, item, x, y)
	if x == nil or y == nil then
		return item .. " goes on a tile. Give x and y, from the placement call."
	end

	local purchasable = SentientSystems_GetPurchasablePlots(city)
	local tiles, purchaseTiles

	if key == CityOperationTypes.PARAM_DISTRICT_TYPE then
		tiles, purchaseTiles = SentientSystems_GetDistrictTiles(city, purchasable, row)
	else
		tiles, purchaseTiles = SentientSystems_GetWonderTiles(city, purchasable, row)
	end

	if SentientSystems_HasTile(tiles, x, y) then
		parameters[CityOperationTypes.PARAM_X] = x
		parameters[CityOperationTypes.PARAM_Y] = y

		return nil
	end

	if SentientSystems_HasTile(purchaseTiles, x, y) then
		return "(" .. x .. ", " .. y .. ") isn't in the city's territory yet. Buy the tile first."
	end

	return "(" .. x .. ", " .. y .. ") isn't a tile where " .. item .. " can go. Use a tile from the placement call."
end

-- As BuildBuilding and ZoneDistrict in ProductionPanel.lua.
local function NeedsTile(city, row, needsPlacement)
	if not needsPlacement or city:GetBuildQueue():HasBeenPlaced(row.Hash) then
		return false
	end

	return not city:GetBuildings():HasBuilding(row.Hash)
end

-- As MAX_QUEUE_SIZE in ProductionHelper.lua.
local MAX_QUEUE_SIZE = 7

-- As GetBuildInsertMode, but a full queue is refused, not overwritten.
local function SetInsertMode(parameters, buildQueue, append)
	if not append then
		parameters[CityOperationTypes.PARAM_INSERT_MODE] = CityOperationTypes.VALUE_REPLACE_AT
		parameters[CityOperationTypes.PARAM_QUEUE_DESTINATION_LOCATION] = 0

		return nil
	end

	if buildQueue:GetSize() - 1 >= MAX_QUEUE_SIZE then
		return "This city's production queue is full. It holds " .. MAX_QUEUE_SIZE .. " items after the current one."
	end

	parameters[CityOperationTypes.PARAM_INSERT_MODE] = CityOperationTypes.VALUE_APPEND

	return nil
end

local function StartBuild(city, parameters, buildQueue, checkParams, item)
	if not CityManager.CanStartOperation(city, CityOperationTypes.BUILD, parameters, true) then
		return GetProduceFailure(buildQueue, checkParams, item) or "The game won't start " .. item .. " in this city."
	end

	CityManager.RequestOperation(city, CityOperationTypes.BUILD, parameters)

	return nil
end

local function SetProduction(playerID, cityID, item, x, y, append)
	local city, failure = SentientSystems_FindCity(playerID, cityID)

	if failure ~= nil then
		return failure
	end

	local row, key, needsPlacement = FindProductionItem(item)

	if row == nil then
		return GetNotItemReason(item, "production")
	end

	local buildQueue = city:GetBuildQueue()
	local checkParams = GetCheckParams(row, key)

	-- The panel lists only what CanProduce allows when it only tests.
	if not buildQueue:CanProduce(checkParams, true) then
		return item .. " isn't one of this city's production choices."
	end

	local parameters = { [key] = row.Hash }

	failure = SetInsertMode(parameters, buildQueue, append)

	if failure ~= nil then
		return failure
	end

	-- The tile check explains a missing tile better than CanProduce.
	if NeedsTile(city, row, needsPlacement) then
		failure = SetPlacementTile(parameters, city, row, key, item, x, y)
	else
		failure = GetProduceFailure(buildQueue, checkParams, item)
	end

	if failure ~= nil then
		return failure
	end

	failure = StartBuild(city, parameters, buildQueue, checkParams, item)

	-- Both fire it; only setting fires CityProductionChanged.
	return SentientSystems_Watched(failure, SentientSystems_WatchCity(playerID, cityID, "CityProductionQueueChanged"))
end

-- As ConfirmPlaceDistrict and ConfirmPlaceWonder in the placement view.
function SentientSystems_SetProduction(playerID, cityID, item, x, y, append)
	return SentientSystems_RunAction("SetProduction", SetProduction, playerID, cityID, item, x, y, append)
end

local function GetPurchaseParams(purchase, row, key, item)
	local params = { [CityCommandTypes.PARAM_YIELD_TYPE] = GameInfo.Yields[purchase.yield].Index }

	if key == CityOperationTypes.PARAM_UNIT_TYPE then
		params[CityCommandTypes.PARAM_UNIT_TYPE] = row.Hash
		params[CityCommandTypes.PARAM_MILITARY_FORMATION_TYPE] = MilitaryFormationTypes.STANDARD_MILITARY_FORMATION
	elseif key == CityOperationTypes.PARAM_BUILDING_TYPE then
		params[CityCommandTypes.PARAM_BUILDING_TYPE] = row.Hash
	else
		return nil, item .. " can't be bought with this action, which buys units and buildings."
	end

	return params, nil
end

-- The panel's text is added when the player can't afford it.
local function GetBuyFailure(city, params, canAfford, purchase, item, yield)
	local canStart, results = CityManager.CanStartCommand(city, CityCommandTypes.PURCHASE, false, params, true)

	if canStart and canAfford then
		return nil
	end

	local reasons = SentientSystems_GetFailureReasons(results, CityCommandResults.FAILURE_REASONS)

	if not canAfford then
		reasons[#reasons + 1] = SentientSystems_LookupText(purchase.cantAffordKey)
	end

	return WithReasons("This city can't buy " .. item .. " with " .. yield, reasons)
end

local function Purchase(playerID, cityID, item, yield)
	local city, failure = SentientSystems_FindCity(playerID, cityID)

	if failure ~= nil then
		return failure
	end

	local purchase = SENTIENTSYSTEMS_PURCHASE_YIELDS[yield]

	if purchase == nil then
		return tostring(yield) .. " isn't a yield to buy with. Use gold or faith."
	end

	local row, key = FindProductionItem(item)

	if row == nil then
		return GetNotItemReason(item, "purchases")
	end

	local params

	params, failure = GetPurchaseParams(purchase, row, key, item)

	if failure ~= nil then
		return failure
	end

	-- The panel lists only what CanStartCommand allows when it only tests.
	if not CityManager.CanStartCommand(city, CityCommandTypes.PURCHASE, true, params, false) then
		return item .. " isn't one of this city's " .. yield .. " purchase choices."
	end

	local canAfford = purchase.store(Players[playerID]):CanAfford(cityID, row.Hash)

	failure = GetBuyFailure(city, params, canAfford, purchase, item, yield)

	if failure ~= nil then
		return failure
	end

	CityManager.RequestCommand(city, CityCommandTypes.PURCHASE, params)

	return SentientSystems_Watched(nil, SentientSystems_WatchCity(playerID, cityID, "CityMadePurchase", true))
end

-- As PurchaseUnit and PurchaseBuilding; the game gives no afford reason.
function SentientSystems_Purchase(playerID, cityID, item, yield)
	return SentientSystems_RunAction("Purchase", Purchase, playerID, cityID, item, yield)
end

local function FindPurchasableTile(city, x, y)
	for _, plotIndex in ipairs(SentientSystems_GetPurchasablePlots(city)) do
		local plot = Map.GetPlotByIndex(plotIndex)

		if plot:GetX() == x and plot:GetY() == y then
			return plotIndex
		end
	end

	return nil
end

local function GetTileCostFailure(player, city, plotIndex)
	local cost = city:GetGold():GetPlotPurchaseCost(plotIndex)
	local gold = player:GetTreasury():GetGoldBalance()

	if cost > gold then
		return SentientSystems_LookupText(SENTIENTSYSTEMS_NEED_MORE_GOLD_KEY, cost - math.floor(gold))
	end

	return nil
end

local function RequestCityCommand(city, command, params, refusal)
	if not CityManager.CanStartCommand(city, command, params) then
		return refusal
	end

	CityManager.RequestCommand(city, command, params)

	return nil
end

local function PurchaseTile(playerID, cityID, x, y)
	local city, failure = SentientSystems_FindCity(playerID, cityID)

	if failure ~= nil then
		return failure
	end

	failure = SentientSystems_GetOffMapFailure(x, y)

	if failure ~= nil then
		return failure
	end

	local plotIndex = FindPurchasableTile(city, x, y)

	if plotIndex == nil then
		return "(" .. x .. ", " .. y .. ") isn't a tile this city can buy. Use a tile from the purchases choice."
	end

	failure = GetTileCostFailure(Players[playerID], city, plotIndex)

	if failure ~= nil then
		return failure
	end

	local params = SentientSystems_GetTileParams(CityCommandTypes, x, y)

	params[CityCommandTypes.PARAM_PLOT_PURCHASE] = UI.GetInterfaceModeParameter(CityCommandTypes.PARAM_PLOT_PURCHASE)

	failure = RequestCityCommand(city, CityCommandTypes.PURCHASE, params, "The game won't buy (" .. x .. ", " .. y .. ") for this city.")

	return SentientSystems_Watched(failure, SentientSystems_WatchCity(playerID, cityID))
end

-- As OnClickPurchasePlot in PlotInfo.lua, with the lens's tooltip.
function SentientSystems_PurchaseTile(playerID, cityID, x, y)
	return SentientSystems_RunAction("PurchaseTile", PurchaseTile, playerID, cityID, x, y)
end

local function GetCityTargetTiles(city)
	local R = CityCommandResults

	return SentientSystems_GetTargetTiles(CityManager.GetCommandTargets(city, CityCommandTypes.RANGE_ATTACK, {}), R.PLOTS, R.MODIFIERS, R.MODIFIER_IS_TARGET)
end

local function CityAttack(playerID, cityID, x, y)
	local city, failure = SentientSystems_FindCity(playerID, cityID)

	if failure ~= nil then
		return failure
	end

	failure = SentientSystems_GetUnseenTileFailure(playerID, x, y)

	if failure ~= nil then
		return failure
	end

	failure = SentientSystems_GetTargetFailure(GetCityTargetTiles(city), x, y)

	if failure ~= nil then
		return failure
	end

	failure = RequestCityCommand(city, CityCommandTypes.RANGE_ATTACK, SentientSystems_GetTileParams(UnitOperationTypes, x, y), "The game won't start that attack.")

	return SentientSystems_Watched(failure, SentientSystems_WatchCity(playerID, cityID))
end

-- A city's shot is a city command, and the UI shows no war dialog for it.
function SentientSystems_CityAttack(playerID, cityID, x, y)
	return SentientSystems_RunAction("CityAttack", CityAttack, playerID, cityID, x, y)
end
