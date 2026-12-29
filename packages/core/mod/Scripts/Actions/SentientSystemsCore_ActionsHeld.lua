-- Held requests: docs/design/architecture.md#held-requests

-- By the name that the agent players mod keeps.
local heldActions = {}

function SentientSystems_AddHeldAction(name, action)
	heldActions[name] = action
end

function SentientSystems_HoldRequest(name, playerID, ...)
	local holdRequest = ExposedMembers.SentientSystems.holdRequest

	if holdRequest == nil or playerID == Game.GetLocalPlayer() then
		return false
	end

	holdRequest(name, playerID, ...)

	return true
end

function SentientSystems_SendHeldRequest(name, playerID, ...)
	local reason = SentientSystems_TryAction(name, heldActions[name], playerID, ...)

	return reason
end
