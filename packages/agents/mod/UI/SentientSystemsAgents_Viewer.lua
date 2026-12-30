-- Viewer: docs/design/agents/cover-and-spectator.md#the-viewer

-- Kept, since a viewer's panel replaces it.
local GetSeatedPlayer = Game.GetLocalPlayer

-- None is shared before the first switch.
function SentientSystems_GetViewer()
	local shared = ExposedMembers.SentientSystemsAgents

	return shared and shared.viewerID or GetSeatedPlayer()
end

-- False while an agent has the seat.
function SentientSystems_IsViewerSeated()
	return GetSeatedPlayer() == SentientSystems_GetViewer()
end
