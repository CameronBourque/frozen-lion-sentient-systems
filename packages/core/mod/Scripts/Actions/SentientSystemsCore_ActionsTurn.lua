-- End turn: docs/design/core/mod/actions/turn.md

SentientSystems_Include("SentientSystemsCore_StateBlockers")
SentientSystems_Include("SentientSystemsCore_StateProposals")

-- The units list stands in: docs/findings/state/end-turn-blockers.md
local UNIT_BLOCKERS = {
	ENDTURN_BLOCKING_UNITS = true,
	ENDTURN_BLOCKING_UNIT_NEEDS_ORDERS = true,
	ENDTURN_BLOCKING_STACKED_UNITS = true,
}

-- A second request in one turn can skip a turn.
local requestedTurns = {}

-- A cancelled end starts the same turn again: docs/findings/actions/end-turn.md
function SentientSystems_ForgetEndTurn(playerID)
	requestedTurns[playerID] = nil
end

-- The vote action ends the turn through it too.
function SentientSystems_RequestEndTurn(playerID)
	local held = SentientSystems_HoldRequest("EndTurn", playerID)

	if not held then
		UI.RequestAction(ActionTypes.ACTION_ENDTURN)
	end

	requestedTurns[playerID] = Game.GetCurrentGameTurn()

	return held
end

-- A held end turn skips the checks, so a new blocker can't stop the round.
SentientSystems_AddHeldAction("EndTurn", function(playerID)
	SentientSystems_RequestEndTurn(playerID)
end)

local function GetTurnBlockers(playerID)
	local blockers = SentientSystems_GetBlockerState(playerID)
	local list = {}

	for _, blocker in ipairs(blockers.list) do
		if not UNIT_BLOCKERS[blocker.type] then
			list[#list + 1] = blocker
		end
	end

	return { list = list, units = blockers.units }
end

local function ListBlockers(list)
	local listed = {}

	for _, blocker in ipairs(list) do
		local choice = blocker.choice and " (the " .. blocker.choice .. " choice)" or ""

		listed[#listed + 1] = blocker.type .. choice
	end

	return listed
end

-- As DoEndTurn in ActionPanel.lua, which ends only with no blocker.
local function GetBlockedFailure(blockers)
	local listed = ListBlockers(blockers.list)
	local parts = {}

	if #listed > 0 then
		parts[#parts + 1] = " Blockers: " .. table.concat(listed, ", ") .. "."
	end

	if #blockers.units > 0 then
		parts[#parts + 1] = " Units that need orders: " .. table.concat(blockers.units, ", ") .. "."
	end

	if #parts == 0 then
		return nil
	end

	return "Resolve the blockers first, or pass force to end the turn anyway." .. table.concat(parts)
end

local function EndTurn(playerID, force)
	SentientSystems_GetPlayer(playerID)

	local turn = Game.GetCurrentGameTurn()

	if requestedTurns[playerID] == turn then
		return "You already ended turn " .. turn .. ". Wait for your next turn."
	end

	-- It would only close the leader screen, and the AI turns wait.
	local sessionFailure = SentientSystems_GetOpenSessionFailure(playerID)

	if sessionFailure ~= nil then
		return sessionFailure
	end

	local blockers = GetTurnBlockers(playerID)

	if not force then
		local failure = GetBlockedFailure(blockers)

		if failure ~= nil then
			return failure
		end
	end

	local held = SentientSystems_RequestEndTurn(playerID)

	return nil, { held = held or nil, skipped = force and blockers or nil }
end

function SentientSystems_EndTurn(playerID, force)
	return SentientSystems_RunAction("EndTurn", EndTurn, playerID, force)
end
