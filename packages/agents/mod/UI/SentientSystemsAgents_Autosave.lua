-- Autosaves: docs/design/agents/slot-type/game-modes.md#saves

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_SaveFolder")

-- The lobby's first seat, which is always yours.
local YOUR_PLAYER_ID = 0

local folder = SentientSystems_GetSaveFolder()

-- A load begins your turn too: docs/findings/actions/end-turn.md
local loadedTurn = GameConfiguration.IsSavedGame() and Game.GetCurrentGameTurn()

local function GetAutosaveName(turn)
	return string.format("AutoSave_%s_%04d", tostring(GameConfiguration.GetValue("GAME_SYNC_RANDOM_SEED")), turn)
end

-- A turn can begin again: docs/findings/actions/end-turn.md
local function AutosaveTurn(playerID, isFirstTime)
	if playerID ~= YOUR_PLAYER_ID or not isFirstTime then
		return
	end

	local turn = Game.GetCurrentGameTurn()

	if turn ~= loadedTurn and turn % Options.GetUserOption("Gameplay", "AutoSaveFrequency") == 0 then
		SentientSystems_SaveToFolder(SentientSystems_GetAutosaveFolder(folder), GetAutosaveName(turn), SaveTypes.SINGLE_PLAYER)
	end
end

if folder then
	Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("AutosaveTurn", AutosaveTurn))
end
