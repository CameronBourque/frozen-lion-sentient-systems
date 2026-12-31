-- Emergencies, as WorldCrisisPopup.lua: docs/findings/choices/emergencies.md

local function Lines(list)
	local lines = {}

	for _, line in ipairs(list or {}) do
		lines[#lines + 1] = SentientSystems_CleanText(line)
	end

	return lines
end

-- The target's own goals for the target, the members' for anyone else.
local function GetGoals(entry, playerID)
	local goals = {}

	for _, goal in ipairs(entry.TargetID == playerID and entry.TargetGoalsTable or entry.GoalsTable or {}) do
		local name = SentientSystems_CleanText(goal.Name)

		if name ~= nil then
			goals[#goals + 1] = name
		end
	end

	return goals
end

local function GetRewards(entry, hostile)
	local members = {}

	for _, list in ipairs({ entry.MemberRewardsTextFirst, entry.MemberRewardsTextTop, entry.MemberRewardsTextBottom, entry.MemberRewardsTextExtra }) do
		for _, line in ipairs(Lines(list)) do
			members[#members + 1] = line
		end
	end

	members[#members + 1] = SentientSystems_CleanText(entry.ExtraRewards)

	return { members = members, target = hostile and Lines(entry.TargetRewardsText) or {} }
end

-- The popup reads it only from the blocker's notification, so must this.
function SentientSystems_GetEmergencyChoices(player)
	local playerID = player:GetID()

	if not SentientSystems_HasBlocker(playerID, "ENDTURN_BLOCKING_EMERGENCY_NEEDS_ATTENTION") then
		return nil
	end

	local manager = Game.GetEmergencyManager()
	local waiting = manager:GetNextBlockingEmergency(playerID)
	local entry

	for _, candidate in ipairs(waiting and manager:GetEmergencyInfoTable(playerID) or {}) do
		if candidate.EmergencyType == waiting.eEmergencyType and candidate.TargetID == waiting.eTarget then
			entry = candidate
			break
		end
	end

	if entry == nil then
		return nil
	end

	local hostile = GameInfo.Emergencies_XP2[entry.EmergencyType].Hostile == true
	local ongoing = entry.TurnsLeft >= 0
	local target, targetUnmet = SentientSystems_GetShownPlayer(playerID, entry.TargetID)
	local members = {}
	local buffs = ongoing and Lines(entry.BuffsText) or {}

	for _, memberID in ipairs(entry.MemberIDs) do
		if memberID ~= -1 then
			local member, unmet = SentientSystems_GetShownPlayer(playerID, memberID)

			members[#members + 1] = { player = member, unmet = unmet }
		end
	end

	if ongoing then
		buffs[#buffs + 1] = SentientSystems_CleanText(entry.ExtraBuffs)
	end

	local succeeded

	if not ongoing then
		succeeded = entry.bSuccess == true
	end

	return {
		{
			type = GameInfo.EmergencyAlliances[entry.EmergencyType].EmergencyType,
			name = Locale.Lookup(entry.NameText),
			description = SentientSystems_CleanText(entry.ShortDescriptionText),
			goal = SentientSystems_CleanText(entry.GoalDescription),
			target = target,
			targetUnmet = targetUnmet,
			targetCity = entry.TargetCityName ~= "" and Locale.Lookup(entry.TargetCityName) or nil,
			hostile = hostile,
			turnsLeft = entry.TurnsLeft,
			succeeded = succeeded,
			options = entry.HasBegun and { "acknowledge" } or { "join", "reject" },
			members = members,
			goals = GetGoals(entry, playerID),
			scoring = ongoing and entry.TargetID ~= playerID and Lines(entry.ScoreSourcesTable) or nil,
			buffs = buffs,
			rewards = GetRewards(entry, hostile),
		},
	}
end
