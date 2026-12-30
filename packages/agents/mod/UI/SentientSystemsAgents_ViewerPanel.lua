-- Your panels: docs/design/agents/cover-and-spectator.md#your-panels

include("Civ6Common")
include("SentientSystemsAgents_Viewer")

-- Each expansion replaces a panel's script, and includes the one before it.
function SentientSystems_LoadViewerPanel(base, expansion1, expansion2)
	-- Each UI state has its own Game table, so no other script reads this.
	Game.GetLocalPlayer = SentientSystems_GetViewer
	Game.GetLocalObserver = SentientSystems_GetViewer

	if IsExpansion2Active() then
		include(expansion2)
	elseif IsExpansion1Active() then
		include(expansion1)
	else
		include(base)
	end
end
