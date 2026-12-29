-- Autosaves: docs/design/agents/slot-type/game-modes.md#autosaves

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_SaveFolder")
include("SentientSystemsAgents_AutosaveFolders")
include("SentientSystemsAgents_AutosaveSetting")

-- The lobby's first seat, which is always yours.
local YOUR_PLAYER_ID = 0

local folder = SentientSystems_GetSaveFolder()

-- A load begins your turn too: docs/findings/actions/end-turn.md
local loadedTurn = GameConfiguration.IsSavedGame() and Game.GetCurrentGameTurn()

local autosaveFolder
local isAutosaving = false

local function SaveTurn()
	local name = SentientSystems_GetAutosaveName(Game.GetCurrentGameTurn())

	isAutosaving = SentientSystems_SaveToFolder(autosaveFolder, name, SaveTypes.SINGLE_PLAYER)
end

-- A mod can't move files: docs/findings/tuner/autosaves.md
local function ChooseFolder(current, previous)
	if loadedTurn then
		autosaveFolder = current.path
	else
		autosaveFolder = previous.path
		SentientSystems_DeleteAutosavesPast(0, previous.saves)
	end

	SaveTurn()
end

-- A turn can begin again: docs/findings/actions/end-turn.md
local function AutosaveTurn(playerID, isFirstTime)
	if playerID ~= YOUR_PLAYER_ID or not isFirstTime then
		return
	end

	local turn = Game.GetCurrentGameTurn()

	if turn == loadedTurn or turn % SentientSystems_GetAutosaveFrequency() ~= 0 then
		return
	end

	if autosaveFolder then
		SaveTurn()
	else
		SentientSystems_FindAutosaveFolders(folder, ChooseFolder)
	end
end

local function DeleteOldAutosaves(saves)
	SentientSystems_DeleteAutosavesPast(Options.GetUserOption("Gameplay", "AutoSaveKeepCount"), saves)
end

-- The game's own autosave completes on the same turn, with its own option.
local function CheckOldAutosaves(_, _, options)
	if isAutosaving and options == SaveLocationOptions.NO_OPTIONS then
		isAutosaving = false
		SentientSystems_ListAutosaves(autosaveFolder, DeleteOldAutosaves)
	end
end

if folder then
	Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("AutosaveTurn", AutosaveTurn))
	Events.SaveComplete.Add(SentientSystems_CatchErrors("CheckOldAutosaves", CheckOldAutosaves))
	LuaEvents.FileListQueryResults.Add(SentientSystems_CatchErrors("TakeAutosaveList", SentientSystems_TakeAutosaveList))
end
