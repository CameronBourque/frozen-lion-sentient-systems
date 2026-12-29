-- Loads in a game: docs/design/agents/slot-type/game-modes.md#starts-and-loads

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_PendingLoad")

-- A hosted game can't load one itself: docs/findings/lua/in-game-load.md
local HandOverLoad = SentientSystems_CatchErrors("HandOverLoad", function(file)
	SentientSystems_SetPendingLoad(file)
	Events.ExitToMainMenu()
end)

LuaEvents.SentientSystemsAgents_LoadGame.Add(HandOverLoad)
ContextPtr:SetShutdown(function()
	LuaEvents.SentientSystemsAgents_LoadGame.Remove(HandOverLoad)
end)
