-- Held requests: docs/design/architecture.md#held-requests

-- By player ID, each in the order they came.
local heldRequests = {}

-- Core calls it inside an action, so it prints nothing.
function SentientSystems_KeepHeldRequest(name, playerID, ...)
	local requests = heldRequests[playerID] or {}

	requests[#requests + 1] = { name = name, arguments = { ... } }
	heldRequests[playerID] = requests
end

local function SendRequest(playerID, request)
	local reason = ExposedMembers.SentientSystems.sendHeldRequest(request.name, playerID, unpack(request.arguments))

	if reason ~= nil then
		print("Player " .. playerID .. "'s held " .. request.name .. " didn't go out: " .. reason)
	end
end

function SentientSystems_SendHeldRequests(playerID)
	local requests = heldRequests[playerID] or {}
	local endTurn = nil

	-- Emptied first, since core may hold a request again.
	heldRequests[playerID] = nil

	for _, request in ipairs(requests) do
		if request.name == "EndTurn" then
			endTurn = request
		else
			SendRequest(playerID, request)
		end
	end

	if endTurn ~= nil then
		SendRequest(playerID, endTurn)
	end
end
