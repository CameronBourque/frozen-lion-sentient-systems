-- Held requests: docs/design/architecture.md#held-requests

-- By player ID, each in the order they came.
local heldRequests = {}

-- By player ID, the last round the agent ended.
local doneRounds = {}

-- The last game turn with a World Congress session.
local congressTurn = nil

-- A session is a second round: docs/design/agents/turn-loop/turn-ends.md
function SentientSystems_GetRound()
	local turn = Game.GetCurrentGameTurn()
	local congress = Game.GetWorldCongress and Game.GetWorldCongress()

	-- Kept, since the session closes before the turn number changes.
	if congress and congress:IsInSession() then
		congressTurn = turn
	end

	return turn .. (congressTurn == turn and " congress" or "")
end

-- Core calls it inside an action, so it prints nothing.
function SentientSystems_KeepHeldRequest(name, playerID, ...)
	if name == "EndTurn" then
		doneRounds[playerID] = SentientSystems_GetRound()

		return
	end

	local requests = heldRequests[playerID] or {}

	requests[#requests + 1] = { name = name, arguments = { ... } }
	heldRequests[playerID] = requests
end

function SentientSystems_IsTurnDone(playerID)
	return doneRounds[playerID] == SentientSystems_GetRound()
end

local function SendRequest(name, playerID, ...)
	local reason = ExposedMembers.SentientSystems.sendHeldRequest(name, playerID, ...)

	if reason ~= nil then
		print("Player " .. playerID .. "'s held " .. name .. " didn't go out: " .. reason)
	end
end

function SentientSystems_SendHeldRequests(playerID)
	local requests = heldRequests[playerID] or {}

	-- Emptied first, since core may hold a request again.
	heldRequests[playerID] = nil

	for _, request in ipairs(requests) do
		SendRequest(request.name, playerID, unpack(request.arguments))
	end
end

function SentientSystems_SendEndTurn(playerID)
	SendRequest("EndTurn", playerID)
end
