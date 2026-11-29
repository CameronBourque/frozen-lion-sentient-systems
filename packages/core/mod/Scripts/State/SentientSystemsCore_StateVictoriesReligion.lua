-- The religion part of the victories section, as the Religion tab of World
-- Rankings shows it. Shape: bridge/src/state/victories.ts.

SentientSystems_Include("SentientSystemsCore_Victories")

-- Returns the religion keys of a player's entry, none for a player with no
-- religion, whom the tab leaves out. A civ that the viewing player has not
-- met is counted but has no ID, as the tab shows only a question mark.
function SentientSystems_GetReligionDetails(player, other)
	local religion = other:GetReligion():GetReligionTypeCreated()

	if religion == -1 then
		return {}
	end

	local converted = {}
	local civs = SentientSystems_GetConvertedCivs(religion)

	for _, id in ipairs(civs) do
		if SentientSystems_IsKnownPlayer(player, id) then
			converted[#converted + 1] = id
		end
	end

	return {
		religion = GameInfo.Religions[religion].ReligionType,
		religionName = Game.GetReligion():GetName(religion),
		civsConverted = #civs,
		convertedCivs = #converted > 0 and converted or nil,
	}
end
