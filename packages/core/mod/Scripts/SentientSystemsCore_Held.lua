-- Held requests: docs/design/architecture/held-requests.md

-- Globals, since the state and the actions each include this file.
SentientSystems_HeldActions = SentientSystems_HeldActions or {}
SentientSystems_HeldRequests = SentientSystems_HeldRequests or {}

function SentientSystems_AddHeldAction(name, action)
	SentientSystems_HeldActions[name] = action
end

local function GetKey(...)
	return table.concat({ ... }, " ")
end

function SentientSystems_IsRequestHeld(name, playerID, ...)
	return SentientSystems_HeldRequests[GetKey(name, playerID, ...)] == true
end

function SentientSystems_HoldRequest(name, playerID, ...)
	local holdRequest = ExposedMembers.SentientSystems.holdRequest

	if holdRequest == nil or playerID == Game.GetLocalPlayer() then
		return false
	end

	if not SentientSystems_IsRequestHeld(name, playerID, ...) then
		holdRequest(name, playerID, ...)
		SentientSystems_HeldRequests[GetKey(name, playerID, ...)] = true
	end

	return true
end

function SentientSystems_SendHeldRequest(name, playerID, ...)
	SentientSystems_HeldRequests[GetKey(name, playerID, ...)] = nil

	local reason = SentientSystems_TryAction(name, SentientSystems_HeldActions[name], playerID, ...)

	return reason
end
