-- Autosave switch: docs/design/agents/slot-type/game-modes.md#autosaves

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_SaveFolder")
include("SentientSystemsAgents_AutosaveSetting")

local TurnOff = SentientSystems_CatchErrors("TurnOffGameAutosave", SentientSystems_TurnOffGameAutosave)
local PutBack = SentientSystems_CatchErrors("PutBackGameAutosave", SentientSystems_PutBackGameAutosave)

-- With no folder, the mod can't autosave, so the game has to.
if SentientSystems_GetSaveFolder() then
	TurnOff()

	-- The options screen opens from the pause menu, and shows the setting.
	LuaEvents.InGameTopOptionsMenu_Show.Add(PutBack)
	LuaEvents.InGameTopOptionsMenu_Close.Add(TurnOff)

	-- The ways out that skip the pause menu.
	Events.LeaveGameComplete.Add(PutBack)
	Events.ExitToMainMenu.Add(PutBack)
	Events.UserConfirmedClose.Add(PutBack)
end
