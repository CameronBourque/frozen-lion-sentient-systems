-- Continents: docs/findings/state/continents.md

-- From the player's own tiles, in the order of the lens's key.
function SentientSystems_GetContinentStates(tiles)
	local revealed = {}
	local continents = {}

	for _, tile in ipairs(tiles) do
		if tile.continent ~= nil then
			revealed[tile.continent] = true
		end
	end

	for _, index in ipairs(Map.GetContinentsInUse()) do
		if revealed[index] then
			local row = GameInfo.Continents[index]

			continents[#continents + 1] = {
				index = index,
				type = row.ContinentType,
				name = Locale.Lookup(row.Description),
			}
		end
	end

	return continents
end
