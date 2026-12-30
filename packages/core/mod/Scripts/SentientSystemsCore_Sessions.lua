-- AI sessions: docs/findings/actions/diplomacy/sessions.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Text")

SENTIENTSYSTEMS_GOODBYE = "CHOICE_EXIT"

-- The proposals section and the deal action handle these sessions.
local DEAL_STATEMENTS = { MAKE_DEAL = true, MAKE_DEMAND = true }

-- As DiplomacySupport_GetPlayerMood in DiplomacyStatementSupport.lua.
local STATE_MOODS = {
	DIPLO_STATE_ALLIED = "HAPPY",
	DIPLO_STATE_DECLARED_FRIEND = "HAPPY",
	DIPLO_STATE_DENOUNCED = "UNHAPPY",
	DIPLO_STATE_WAR = "UNHAPPY",
}

-- A global, so including this file again keeps them.
SentientSystems_SessionMessages = SentientSystems_SessionMessages or {}

-- No game call returns it, so it is lost when the game loads.
SentientSystems_OpenStatements = SentientSystems_OpenStatements or {}

-- With no mood yet, use the state, as GetStatementMood does.
local function GetMoodName(fromID, toID, mood)
	if mood == nil then
		return "ANY"
	end

	if mood ~= DiplomacyMoodTypes.UNDEFINED then
		return DiplomacyManager.GetKeyName(mood) or "ANY"
	end

	local index = Players[fromID]:GetDiplomaticAI():GetDiplomaticStateIndex(toID)

	return STATE_MOODS[GameInfo.DiplomaticStates[index].StateType] or "NEUTRAL"
end

local function GetMatchingRows(rows, matches, leader, mood)
	local found = {}

	for row in rows() do
		if row.Leader == leader and row.Mood == mood and matches(row) then
			found[#found + 1] = row
		end
	end

	return found
end

-- In the order DiplomacySupport_ExtractStatement tries them.
local function FindStatementRows(rows, matches, leader, mood)
	for _, pair in ipairs({ { leader, mood }, { leader, "ANY" }, { "ANY", mood }, { "ANY", "ANY" } }) do
		local found = GetMatchingRows(rows, matches, pair[1], pair[2])

		if #found > 0 then
			return found
		end
	end

	return {}
end

-- As DiplomacySupport_ExtractStatement, an unknown initiator is human.
function SentientSystems_GetStatementRows(fromID, toID, statement)
	local config = statement.Initiator ~= nil and PlayerConfigurations[statement.Initiator]
	local initiator = (config and not config:IsHuman()) and "AI" or "HUMAN"
	local typeName = DiplomacyManager.GetKeyName(statement.StatementType)
	local subTypeName = DiplomacyManager.GetKeyName(statement.StatementSubType)
	local leader = PlayerConfigurations[fromID]:GetLeaderTypeName() or "ANY"
	local mood = GetMoodName(fromID, toID, statement.FromPlayerMood)
	local row = FindStatementRows(GameInfo.DiplomacyStatements, function(candidate)
		return candidate.Type == typeName and candidate.SubType == subTypeName and candidate.Initiator == initiator
	end, leader, mood)[1]

	if row == nil then
		return nil
	end

	return row, FindStatementRows(GameInfo.DiplomacySelections, function(candidate)
		return candidate.Type == row.Selections
	end, leader, mood)
end

function SentientSystems_IsDealStatement(typeName)
	return DEAL_STATEMENTS[typeName] == true
end

local function IsGoodbyeOnly(selections)
	for _, selection in ipairs(selections) do
		if selection.Key ~= SENTIENTSYSTEMS_GOODBYE then
			return false
		end
	end

	return #selections > 0
end

-- As ApplyStatement in DiplomacyActionView.lua.
local function GetStatementReason(row, fromID, toID, statement)
	local key = DiplomacyManager.FindReasonTextKey(row.ReasonText, fromID, statement.AiReason, statement.AiModifier)

	if key == nil then
		return nil
	end

	local agenda = DiplomacyManager.FindReasonAgendaTextKey(fromID, toID, statement.AiReason, statement.AiModifier)

	return SentientSystems_CleanText(Locale.Lookup(key) .. (agenda or ""))
end

function SentientSystems_GetStatementText(row, fromID, toID, statement)
	-- The leader screen passes FromMood, which statements don't have.
	local text = row.StatementText and SentientSystems_CleanText(
		Locale.Lookup(DiplomacyManager.FindTextKey(row.StatementText, fromID, statement.FromMood, toID))
	)

	return text, GetStatementReason(row, fromID, toID, statement)
end

-- A deal, a request, or a statement with no row isn't.
local function IsGoodbyeStatement(fromID, toID, statement, row, selections)
	local typeName = DiplomacyManager.GetKeyName(statement.StatementType)

	return not PlayerConfigurations[fromID]:IsHuman() and not DEAL_STATEMENTS[typeName]
		and row ~= nil and IsGoodbyeOnly(selections)
end

local function CopyStatement(fromID, toID, statement)
	local copy = { from = fromID, to = toID }

	for key, value in pairs(statement) do
		copy[key] = value
	end

	return copy
end

function SentientSystems_KeepStatement(fromID, toID, statement)
	-- The game may reuse the table, so keep a copy.
	SentientSystems_OpenStatements[statement.SessionID] = CopyStatement(fromID, toID, statement)
end

-- Takes a kept statement, so it can close one that came earlier.
function SentientSystems_CloseGoodbye(sessionID)
	local statement = SentientSystems_OpenStatements[sessionID]
	local fromID, toID = statement.from, statement.to
	local row, selections = SentientSystems_GetStatementRows(fromID, toID, statement)

	if not IsGoodbyeStatement(fromID, toID, statement, row, selections) then
		return
	end

	local text, reason = SentientSystems_GetStatementText(row, fromID, toID, statement)

	DiplomacyManager.CloseSession(sessionID)
	SentientSystems_OpenStatements[sessionID] = nil
	SentientSystems_SessionMessages = SentientSystems_AddRecent(SentientSystems_SessionMessages, {
		from = fromID,
		to = toID,
		turn = Game.GetCurrentGameTurn(),
		statement = DiplomacyManager.GetKeyName(statement.StatementType),
		text = text,
		reason = reason,
	})
end

function SentientSystems_CloseGoodbyes(playerID)
	local sessionIDs = {}

	-- A close can bring the next statement, so list them first.
	for sessionID, statement in pairs(SentientSystems_OpenStatements) do
		if statement.to == playerID then
			sessionIDs[#sessionIDs + 1] = sessionID
		end
	end

	for _, sessionID in ipairs(sessionIDs) do
		SentientSystems_CloseGoodbye(sessionID)
	end
end

function SentientSystems_ForgetSession(sessionID)
	SentientSystems_OpenStatements[sessionID] = nil
end

function SentientSystems_HasOpenStatement(playerID)
	for _, statement in pairs(SentientSystems_OpenStatements) do
		if statement.to == playerID then
			return true
		end
	end

	return false
end

-- Beside the seat, it is your screen: docs/design/core/mod/actions/README.md
function SentientSystems_FindSession(playerID, otherID)
	if playerID ~= Game.GetLocalPlayer() or otherID == playerID then
		return nil
	end

	local sessionID = DiplomacyManager.FindOpenSessionID(playerID, otherID)

	if sessionID == nil or sessionID == -1 then
		return nil
	end

	return sessionID, DiplomacyManager.GetSessionInfo(sessionID).FromPlayer == otherID
end

-- A queued session counts, as the game reports it open.
function SentientSystems_FindOpenSession(playerID)
	for otherID = 0, 63 do
		local sessionID = SentientSystems_FindSession(playerID, otherID)

		if sessionID ~= nil then
			return otherID, sessionID
		end
	end

	return nil
end

-- Leaves out the player's own, which stay open a moment after a close.
function SentientSystems_FindSessionFromOther(playerID)
	for otherID = 0, 63 do
		local sessionID, isFromOther = SentientSystems_FindSession(playerID, otherID)

		if isFromOther then
			return otherID, sessionID
		end
	end

	return nil
end

function SentientSystems_GetOpenStatement(playerID, otherID)
	local sessionID = SentientSystems_FindSession(playerID, otherID)

	if sessionID == nil then
		return nil
	end

	local statement = SentientSystems_OpenStatements[sessionID]

	if statement ~= nil and statement.to == playerID and statement.from == otherID then
		return statement, sessionID
	end

	return nil, sessionID
end

function SentientSystems_GetSessionMessages(playerID, otherID)
	local turn = Game.GetCurrentGameTurn()
	local list = {}

	for _, message in ipairs(SentientSystems_SessionMessages) do
		if message.to == playerID and message.from == otherID and message.turn >= turn - 1 then
			list[#list + 1] = { turn = message.turn, statement = message.statement, text = message.text, reason = message.reason }
		end
	end

	return list
end
