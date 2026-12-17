-- Trade routes: docs/findings/choices/trade-routes.md

-- The idle check is the choice's.
SentientSystems_Include("SentientSystemsCore_ChoicesTradeRoutes")

-- As Refresh in TradeRouteChooser.lua.
local function GetStartFailure(player, unit)
	if not GameInfo.Units[unit:GetUnitType()].MakeTradeRoute then
		return "This kind of unit can't make trade routes."
	end

	if SentientSystems_GetBusyTraders(player)[unit:GetID()] then
		return "The trader already has a route."
	end

	if Cities.GetCityInPlot(unit:GetX(), unit:GetY()) == nil then
		return "A trader starts a route from a city. Move it into one first."
	end

	local trade = player:GetTrade()

	if trade:GetNumOutgoingRoutes() >= trade:GetOutgoingRouteCapacity() then
		return "The player has no free trade route slot."
	end

	return nil
end

local function HasRoutePath(unit, ownerID, cityID)
	local origin = Cities.GetCityInPlot(unit:GetX(), unit:GetY())
	local path = Game.GetTradeManager():GetTradeRoutePath(origin:GetOwner(), origin:GetID(), ownerID, cityID)

	return path ~= nil and #path > 0
end

-- As RequestTradeRoute in TradeRouteChooser.lua.
local function GetRouteParams(destination, trader)
	return {
		[UnitOperationTypes.PARAM_X0] = destination:GetX(),
		[UnitOperationTypes.PARAM_Y0] = destination:GetY(),
		[UnitOperationTypes.PARAM_X1] = trader:GetX(),
		[UnitOperationTypes.PARAM_Y1] = trader:GetY(),
	}
end

local function TradeRoute(playerID, unitID, ownerID, cityID)
	local unit, failure = SentientSystems_FindUnit(playerID, unitID)

	if failure ~= nil then
		return failure
	end

	failure = GetStartFailure(Players[playerID], unit)

	if failure ~= nil then
		return failure
	end

	local city

	city, failure = SentientSystems_FindCity(ownerID, cityID)

	if failure ~= nil then
		return failure
	end

	-- The game's checks give no reasons, so every refusal is one answer.
	local refusal = "The trader can't reach " .. Locale.Lookup(city:GetName()) .. ". Pick a city from the trade routes of the city it stands in."

	if not HasRoutePath(unit, ownerID, cityID) then
		return refusal
	end

	return SentientSystems_RequestUnitOperation(unit, UnitOperationTypes.MAKE_TRADE_ROUTE, GetRouteParams(city, unit), refusal)
end

-- An ok result means the game took the route, not that it's travelled.
function SentientSystems_TradeRoute(playerID, unitID, ownerID, cityID)
	return SentientSystems_RunAction("TradeRoute", TradeRoute, playerID, unitID, ownerID, cityID)
end
