-- Autosaves: docs/design/agents/slot-type/game-modes.md#saves

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_SaveFolder")

-- The lobby's first seat, which is always yours.
local YOUR_PLAYER_ID = 0

local folder = SentientSystems_GetSaveFolder()

-- A load begins your turn too: docs/findings/actions/end-turn.md
local loadedTurn = GameConfiguration.IsSavedGame() and Game.GetCurrentGameTurn()

local isAutosaving = false
local listID

local function GetAutosavePrefix()
	return "AutoSave_" .. tostring(GameConfiguration.GetValue("GAME_SYNC_RANDOM_SEED")) .. "_"
end

-- A turn can begin again: docs/findings/actions/end-turn.md
local function AutosaveTurn(playerID, isFirstTime)
	if playerID ~= YOUR_PLAYER_ID or not isFirstTime then
		return
	end

	local turn = Game.GetCurrentGameTurn()

	if turn ~= loadedTurn and turn % Options.GetUserOption("Gameplay", "AutoSaveFrequency") == 0 then
		local name = GetAutosavePrefix() .. string.format("%04d", turn)

		isAutosaving = SentientSystems_SaveToFolder(SentientSystems_GetAutosaveFolder(folder), name, SaveTypes.SINGLE_PLAYER)
	end
end

-- The game's own autosave completes on the same turn, with its own option.
local function ListAutosaves(_, _, options)
	if not isAutosaving or options ~= SaveLocationOptions.NO_OPTIONS then
		return
	end

	isAutosaving = false
	listID = UI.QuerySaveGameList(
		SaveLocations.LOCAL_STORAGE,
		SaveTypes.SINGLE_PLAYER,
		SaveLocationOptions.NORMAL,
		SaveFileTypes.GAME_STATE,
		SentientSystems_GetAutosaveFolder(folder)
	)
end

local function IsNewerSave(a, b)
	return a.time > b.time
end

-- Every script gets every list, so take only the one asked for here.
local function DeleteOldAutosaves(files, id)
	if id ~= listID then
		return
	end

	local prefix = GetAutosavePrefix()
	local saves = {}

	for _, file in ipairs(files) do
		if file.Name:find(prefix, 1, true) == 1 then
			saves[#saves + 1] = { file = file, time = UI.GetSaveGameModificationTimeRaw(file) }
		end
	end

	table.sort(saves, IsNewerSave)

	for i = Options.GetUserOption("Gameplay", "AutoSaveKeepCount") + 1, #saves do
		UI.DeleteSavedGame(saves[i].file)
	end

	UI.CloseFileListQuery(id)
	listID = nil
end

if folder then
	Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("AutosaveTurn", AutosaveTurn))
	Events.SaveComplete.Add(SentientSystems_CatchErrors("ListAutosaves", ListAutosaves))
	LuaEvents.FileListQueryResults.Add(SentientSystems_CatchErrors("DeleteOldAutosaves", DeleteOldAutosaves))
end
