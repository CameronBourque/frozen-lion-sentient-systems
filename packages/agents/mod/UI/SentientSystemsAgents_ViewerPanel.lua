-- Your panels: docs/design/agents/cover-and-spectator.md#your-panels

include("Civ6Common")
include("SentientSystemsAgents_Viewer")

-- Each expansion replaces a panel's script, and includes the one before it.
function SentientSystems_LoadViewerPanel(base, expansion1, expansion2)
	SentientSystems_ReadViewer()

	if IsExpansion2Active() then
		include(expansion2)
	elseif IsExpansion1Active() then
		include(expansion1)
	else
		include(base)
	end
end
