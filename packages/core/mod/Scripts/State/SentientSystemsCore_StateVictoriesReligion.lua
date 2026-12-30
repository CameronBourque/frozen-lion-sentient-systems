-- Religious victory, as World Rankings: docs/findings/state/victories/README.md

SentientSystems_Include("SentientSystemsCore_Victories")

-- An unmet civ counts with no ID, as the tab shows a question mark.
function SentientSystems_GetReligionDetails(player, other)
	local religion = other:GetReligion():GetReligionTypeCreated()

	if religion == -1 then
		return {}
	end

	local converted = {}
	local civs = SentientSystems_GetConvertedCivs(religion)

	for _, id in ipairs(civs) do
		if SentientSystems_IsKnownPlayer(player:GetID(), id) then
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
