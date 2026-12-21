-- Sessions, as DiplomacyActionView.lua: docs/findings/state/diplomacy.md

SentientSystems_Include("SentientSystemsCore_StateProposals")

local NO_REASON = "The game gives no reason."

local function GetSortedSelections(selections)
	local sorted = {}

	for i, selection in ipairs(selections) do
		sorted[i] = selection
	end

	table.sort(sorted, function(a, b)
		return (a.Sort or 0) < (b.Sort or 0)
	end)

	return sorted
end

-- As DiplomacySupport_RemoveInvalidSelections, less reasonless options.
local function GetOptionStatus(player, otherID, selection)
	if selection.DiplomaticActionType == nil then
		return true, nil
	end

	local valid, results = player:GetDiplomacy():IsDiplomaticActionValid(selection.DiplomaticActionType, otherID, true)

	if valid then
		return true, nil
	end

	if results == nil or results.FailureReasons == nil then
		return false, nil
	end

	return true, SentientSystems_GetFailureReasons(results, "FailureReasons")[1] or NO_REASON
end

local function GetOptions(player, otherID, selections)
	local options = {}

	for _, selection in ipairs(GetSortedSelections(selections)) do
		local shown, disabled = GetOptionStatus(player, otherID, selection)

		-- The leader screen offers to stop asking only to an AI.
		if selection.Key == "CHOICE_STOP_ASKING" and PlayerConfigurations[otherID]:IsHuman() then
			shown = false
		end

		if shown then
			options[#options + 1] = {
				key = selection.Key,
				text = selection.Text and SentientSystems_CleanText(Locale.Lookup(selection.Text)),
				disabled = disabled,
			}
		end
	end

	return options
end

local function GetStatementEntry(player, otherID, statement)
	local typeName = DiplomacyManager.GetKeyName(statement.StatementType)
	local subTypeName = DiplomacyManager.GetKeyName(statement.StatementSubType)

	if SentientSystems_IsDealStatement(typeName) then
		return nil
	end

	local entry = { from = otherID, statement = typeName, subType = subTypeName ~= "NONE" and subTypeName or nil }
	local row, selections = SentientSystems_GetStatementRows(otherID, player:GetID(), statement)

	if row == nil then
		entry.unknown = true

		return entry
	end

	entry.text, entry.reason = SentientSystems_GetStatementText(row, otherID, player:GetID(), statement)
	entry.options = GetOptions(player, otherID, selections)

	return entry
end

-- One the player started: docs/findings/actions/diplomacy/first-meetings.md
function SentientSystems_GetSessionEntry(player, otherID)
	local playerID = player:GetID()
	local statement, sessionID = SentientSystems_GetOpenStatement(playerID, otherID)

	if statement ~= nil then
		local entry = GetStatementEntry(player, otherID, statement)

		return entry, entry and sessionID
	end

	if sessionID == nil or DiplomacyManager.GetSessionInfo(sessionID).FromPlayer ~= otherID
		or SentientSystems_GetProposedDeal(playerID, otherID) ~= nil then
		return nil
	end

	-- With no statement up, the mod missed it, and the agent can close it.
	if SentientSystems_HasOpenStatement(playerID) then
		return { from = otherID, queued = true }, sessionID
	end

	return { from = otherID, unknown = true }, sessionID
end

function SentientSystems_GetSessionState(player)
	local list = {}

	for _, other in ipairs(PlayerManager.GetAliveMajors()) do
		local entry = other:GetID() ~= player:GetID() and SentientSystems_GetSessionEntry(player, other:GetID())

		if entry then
			list[#list + 1] = entry
		end
	end

	return list
end
