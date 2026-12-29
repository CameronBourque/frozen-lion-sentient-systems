-- Connection check: docs/design/agents/slot-type/game-modes.md#starts-and-loads

local OFFLINE_TOOLTIP = "Go online in Steam, and sign in to your 2K account. If Civ VI started offline, restart it."

-- The check that grays out the game's own Internet button.
function SentientSystems_GetOfflineProblem()
	return not Network.IsInternetLobbyServiceAvailable() and OFFLINE_TOOLTIP or nil
end
