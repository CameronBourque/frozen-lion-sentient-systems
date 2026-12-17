-- Trade routes, as TradeOverview.lua: docs/findings/state/trade.md

SentientSystems_Include("SentientSystemsCore_ChoicesTradeRoutes")

-- As GetYieldsForRoute.
local function GetRoute(route)
	local origin = Players[route.OriginCityPlayer]:GetCities():FindID(route.OriginCityID)
	local destination = Players[route.DestinationCityPlayer]:GetCities():FindID(route.DestinationCityID)

	if origin == nil or destination == nil then
		return nil
	end

	local originEnd, pathBonus = SentientSystems_GetRouteEnd(origin, destination, "Origin")

	return {
		trader = route.TraderUnitID,
		origin = SentientSystems_GetCityRef(origin),
		destination = SentientSystems_GetCityRef(destination),
		pathBonus = pathBonus,
		yields = { origin = originEnd, destination = SentientSystems_GetRouteEnd(origin, destination, "Destination") },
	}
end

local function AddRoute(routes, route)
	local entry = GetRoute(route)

	if entry ~= nil then
		routes[#routes + 1] = entry
	end
end

-- As ViewMyRoutes, own cities first.
local function GetOutgoing(player)
	local byOwner = {}

	for _, city in player:GetCities():Members() do
		for _, route in ipairs(city:GetTrade():GetOutgoingRoutes()) do
			local owner = route.DestinationCityPlayer

			byOwner[owner] = byOwner[owner] or {}
			byOwner[owner][#byOwner[owner] + 1] = route
		end
	end

	local owners = {}

	for owner in pairs(byOwner) do
		owners[#owners + 1] = owner
	end

	table.sort(owners, function(a, b)
		if (a == player:GetID()) ~= (b == player:GetID()) then
			return a == player:GetID()
		end

		return a < b
	end)

	local routes = {}

	for _, owner in ipairs(owners) do
		for _, route in ipairs(byOwner[owner]) do
			AddRoute(routes, route)
		end
	end

	return routes
end

-- As ViewRoutesToCities.
local function GetIncoming(player)
	local routes = {}

	for _, other in ipairs(Game.GetPlayers()) do
		if other:GetID() ~= player:GetID() then
			for _, city in other:GetCities():Members() do
				for _, route in ipairs(city:GetTrade():GetOutgoingRoutes()) do
					if route.DestinationCityPlayer == player:GetID() then
						AddRoute(routes, route)
					end
				end
			end
		end
	end

	return routes
end

-- As CreatePlayerHeader; the bonus is tourism in percent.
function SentientSystems_GetTradeState(player)
	return {
		outgoing = GetOutgoing(player),
		incoming = GetIncoming(player),
		tourismBonus = GlobalParameters.TOURISM_TRADE_ROUTE_BONUS + player:GetCulture():GetExtraTradeRouteTourismModifier(),
	}
end
