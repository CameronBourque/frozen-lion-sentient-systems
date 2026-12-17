-- Escape rules, as EspionageEscape.lua: docs/findings/choices/spies.md

include("SentientSystemsCore_Common")

-- Every city has a city center, so the screen always allows the last.
local ROUTES = { "DISTRICT_AERODROME", "DISTRICT_HARBOR", "DISTRICT_COMMERCIAL_HUB", "DISTRICT_CITY_CENTER" }

local function GetRoutes(city)
	local routes = {}

	for i, districtType in ipairs(ROUTES) do
		local district = GameInfo.Districts[districtType]
		local route = { type = districtType, name = SentientSystems_LookupText("LOC_ESPIONAGE_ESCAPE_CHOICE_" .. i) }

		if i < #ROUTES and not city:GetDistricts():HasDistrict(district.Index, true, true) then
			route.blocked = { SentientSystems_LookupText("LOC_ESPIONAGE_ESCAPE_NO_DISTRICT", district.Name) }
		else
			route.turns = district.TravelTime
		end

		routes[i] = route
	end

	return routes
end

-- GetNextEscapingSpyID crashes with no spy escaping, so check the blocker.
function SentientSystems_GetNextEscape(player)
	if not SentientSystems_HasBlocker(player:GetID(), "ENDTURN_BLOCKING_SPY_CHOOSE_ESCAPE_ROUTE", "ENDTURN_BLOCKING_SPY_CHOOSE_DRAGNET_PRIORITY") then
		return nil
	end

	local spy = player:GetUnits():FindID(player:GetDiplomacy():GetNextEscapingSpyID())

	if spy == nil then
		return nil
	end

	local city = Cities.GetPlotPurchaseCity(spy:GetX(), spy:GetY())

	return { spy = spy, city = city, routes = GetRoutes(city) }
end
