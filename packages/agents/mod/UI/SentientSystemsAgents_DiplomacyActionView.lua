-- Leader screen: docs/design/agents/cover-and-spectator.md#leader-screen

include("SentientSystemsAgents_ViewerPanel")
SentientSystems_LoadViewerPanel("DiplomacyActionView", "DiplomacyActionView_Expansion1", "DiplomacyActionView_Expansion2")

-- The game sends these for the player in the seat, an agent in a switch.
local function OnlyWhenSeated(handler)
	return function(...)
		if SentientSystems_IsViewerSeated() then
			handler(...)
		end
	end
end

OnDiplomacyStatement = OnlyWhenSeated(OnDiplomacyStatement)
OnLocalPlayerTurnBegin = OnlyWhenSeated(OnLocalPlayerTurnBegin)
OnLocalPlayerTurnEnd = OnlyWhenSeated(OnLocalPlayerTurnEnd)
