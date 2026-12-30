-- Viewer: docs/design/agents/cover-and-spectator.md#the-viewer

-- None is shared before the first switch.
function SentientSystems_GetViewer()
	return ExposedMembers.SentientSystemsAgents.viewerID or Game.GetLocalPlayer()
end
