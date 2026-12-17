-- Lookups by the bridge's IDs: docs/design/core/mod/README.md

SENTIENTSYSTEMS_YIELDS = {
	culture = "CULTURE",
	faith = "FAITH",
	food = "FOOD",
	gold = "GOLD",
	production = "PRODUCTION",
	science = "SCIENCE",
}

function SentientSystems_GetPlayer(playerID)
	local player = Players[playerID]

	if player == nil then
		error("no player " .. tostring(playerID), 0)
	end

	return player
end

function SentientSystems_GetCityRef(city)
	if city == nil then
		return nil
	end

	return { owner = city:GetOwner(), id = city:GetID(), name = Locale.Lookup(city:GetName()) }
end

-- A number that is no player has an object whose GetCities is empty.
function SentientSystems_FindCity(playerID, cityID)
	local player = Players[playerID]
	local cities = player and player:GetCities()
	local city = cities and cities:FindID(cityID)

	if city == nil then
		return nil, "Player " .. tostring(playerID) .. " has no city " .. tostring(cityID) .. "."
	end

	return city, nil
end

function SentientSystems_GetPosition(plot)
	return { x = plot:GetX(), y = plot:GetY() }
end
