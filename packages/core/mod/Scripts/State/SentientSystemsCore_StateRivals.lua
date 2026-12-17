-- Rivals: docs/findings/state/tile-visibility.md

-- A banner shows on a revealed tile, fogged or not.
function SentientSystems_GetRivalCityStates(playerID)
	local visibility = PlayersVisibility[playerID]
	local cities = {}

	for _, player in ipairs(PlayerManager.GetAlive()) do
		local owner = player:GetID()

		if owner ~= playerID then
			for _, city in player:GetCities():Members() do
				if visibility:IsRevealed(city:GetX(), city:GetY()) then
					cities[#cities + 1] = {
						owner = owner,
						id = city:GetID(),
						name = Locale.Lookup(city:GetName()),
						x = city:GetX(),
						y = city:GetY(),
						population = city:GetPopulation(),
						capital = city:IsCapital(),
						defense = SentientSystems_GetCityDefense(player, city),
						religion = SentientSystems_GetCityReligion(city),
					}
				end
			end
		end
	end

	return cities
end

-- IsUnitVisible leaves out a stealthy unit on a visible tile.
function SentientSystems_GetRivalUnitStates(playerID)
	local visibility = PlayersVisibility[playerID]
	local units = {}

	for _, player in ipairs(PlayerManager.GetAlive()) do
		local owner = player:GetID()

		if owner ~= playerID then
			for _, unit in player:GetUnits():Members() do
				if SentientSystems_IsUnitOnMap(unit) and visibility:IsVisible(unit:GetX(), unit:GetY()) and visibility:IsUnitVisible(unit) then
					units[#units + 1] = {
						owner = owner,
						id = unit:GetID(),
						type = GameInfo.Units[unit:GetType()].UnitType,
						x = unit:GetX(),
						y = unit:GetY(),
						health = SentientSystems_GetHealth(unit:GetMaxDamage(), unit:GetDamage()),
						religion = SentientSystems_GetUnitReligion(unit),
						religiousStrength = SentientSystems_GetReligiousStrength(unit),
					}
				end
			end
		end
	end

	return units
end
