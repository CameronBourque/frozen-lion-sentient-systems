-- Held requests: docs/design/architecture.md#held-requests

-- By player ID, each in the order they came.
local heldRequests = {}

-- By player ID, the last game turn the agent ended.
local doneTurns = {}

-- Core calls it inside an action, so it prints nothing.
function SentientSystems_KeepHeldRequest(name, playerID, ...)
	if name == "EndTurn" then
		doneTurns[playerID] = Game.GetCurrentGameTurn()

		return
	end

	local requests = heldRequests[playerID] or {}

	requests[#requests + 1] = { name = name, arguments = { ... } }
	heldRequests[playerID] = requests
end

function SentientSystems_IsTurnDone(playerID)
	return doneTurns[playerID] == Game.GetCurrentGameTurn()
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
