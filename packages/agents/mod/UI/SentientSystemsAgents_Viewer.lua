-- Viewer: docs/design/agents/cover-and-spectator.md#the-viewer

-- Kept, since SentientSystems_ReadViewer replaces it.
local GetSeatedPlayer = Game.GetLocalPlayer

-- None is shared before the first switch.
function SentientSystems_GetViewer()
	local shared = ExposedMembers.SentientSystemsAgents

	return shared and shared.viewerID or GetSeatedPlayer()
end

-- Each UI state has its own Game table, so only the caller's script reads it.
function SentientSystems_ReadViewer()
	Game.GetLocalPlayer = SentientSystems_GetViewer
	Game.GetLocalObserver = SentientSystems_GetViewer
end

-- False while an agent has the seat.
function SentientSystems_IsViewerSeated()
	return GetSeatedPlayer() == SentientSystems_GetViewer()
end
