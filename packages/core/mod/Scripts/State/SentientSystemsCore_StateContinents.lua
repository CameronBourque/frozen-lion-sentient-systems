-- Continents: docs/findings/state/continents.md

-- As ShowContinentLensKey in ModalLensPanel.lua.
function SentientSystems_GetContinentStates()
	local continents = {}

	for _, index in ipairs(Map.GetContinentsInUse()) do
		if next(Map.GetVisibleContinentPlots(index)) ~= nil then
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
