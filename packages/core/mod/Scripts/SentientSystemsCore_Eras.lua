-- Age rules, as EraProgressPanel.lua: docs/findings/state/eras.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Text")

-- Heroic before golden, and golden before dark.
function SentientSystems_GetAge(eras, playerID)
	if eras:HasHeroicGoldenAge(playerID) then
		return "heroic"
	elseif eras:HasGoldenAge(playerID) then
		return "golden"
	elseif eras:HasDarkAge(playerID) then
		return "dark"
	end

	return "normal"
end

-- A heroic age counts as golden.
function SentientSystems_GetDedicationText(eras, playerID, row, age)
	if age == "heroic" or age == "golden" then
		local text = SentientSystems_LookupText(row.GoldenAgeBonusDescription)

		if eras:IsPlayerAlwaysAllowedCommemorationQuest(playerID) then
			text = text .. "\n" .. SentientSystems_LookupText(row.NormalAgeBonusDescription)
		end

		return text
	elseif age == "dark" then
		return SentientSystems_LookupText(row.DarkAgeBonusDescription)
	end

	return SentientSystems_LookupText(row.NormalAgeBonusDescription)
end

-- Read only while the blocker is up: docs/findings/choices/spies.md
function SentientSystems_GetPendingDedication(player)
	local playerID = player:GetID()

	if not SentientSystems_HasBlocker(playerID, "ENDTURN_BLOCKING_COMMEMORATION_AVAILABLE") then
		return nil
	end

	local eras = Game.GetEras()
	local picks = eras:GetPlayerNumAllowedCommemorations(playerID)
	local rows = {}

	for _, index in ipairs(eras:GetPlayerCommemorateChoices(playerID)) do
		rows[#rows + 1] = GameInfo.CommemorationTypes[index]
	end

	if picks <= 0 or #rows == 0 then
		return nil
	end

	return { eras = eras, picks = picks, age = SentientSystems_GetAge(eras, playerID), rows = rows }
end
