-- Held requests: docs/design/architecture/held-requests.md

SentientSystems_Include("SentientSystemsCore_Events")

-- Globals, since the state and the actions each include this file.
SentientSystems_HeldActions = SentientSystems_HeldActions or {}
SentientSystems_HeldRequests = SentientSystems_HeldRequests or {}

function SentientSystems_AddHeldAction(name, action, getLabel)
	SentientSystems_HeldActions[name] = { run = action, getLabel = getLabel }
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

	if SentientSystems_IsRequestHeld(name, playerID, ...) then
		return true
	end

	holdRequest(name, playerID, ...)

	-- An end turn counts for one round only, so a note could outlive it.
	if name ~= "EndTurn" then
		SentientSystems_HeldRequests[GetKey(name, playerID, ...)] = true
	end

	return true
end

function SentientSystems_SendHeldRequest(name, playerID, ...)
	SentientSystems_HeldRequests[GetKey(name, playerID, ...)] = nil

	local action = SentientSystems_HeldActions[name]
	local reason = SentientSystems_TryAction(name, action.run, playerID, ...)

	if reason ~= nil and action.getLabel ~= nil then
		SentientSystems_NoteRequestFailed(playerID, action.getLabel(...), reason)
	end

	return reason
end
