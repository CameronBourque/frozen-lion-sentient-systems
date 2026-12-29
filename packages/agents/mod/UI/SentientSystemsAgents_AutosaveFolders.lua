-- Autosave folders: docs/design/agents/slot-type/game-modes.md#autosaves

local FOLDERS = { "auto/1", "auto/2" }
local PREFIX = "AutoSave_"

-- By the ID of the query that each one waits for.
local listeners = {}

function SentientSystems_GetAutosaveName(turn)
	return PREFIX .. string.format("%04d", turn)
end

local function IsNewerSave(a, b)
	return a.time > b.time
end

local function GetNewestFirst(files)
	local saves = {}

	for _, file in ipairs(files) do
		if file.Name:find(PREFIX, 1, true) == 1 then
			saves[#saves + 1] = { file = file, time = UI.GetSaveGameModificationTimeRaw(file) }
		end
	end

	table.sort(saves, IsNewerSave)

	return saves
end

function SentientSystems_ListAutosaves(path, listener)
	local id = UI.QuerySaveGameList(SaveLocations.LOCAL_STORAGE, SaveTypes.SINGLE_PLAYER, SaveLocationOptions.NORMAL, SaveFileTypes.GAME_STATE, path)

	listeners[id] = listener
end

-- Every script gets every list, so take only the ones asked for here.
function SentientSystems_TakeAutosaveList(files, id)
	local listener = listeners[id]

	if listener then
		listeners[id] = nil
		listener(GetNewestFirst(files))
		UI.CloseFileListQuery(id)
	end
end

function SentientSystems_DeleteAutosavesPast(count, saves)
	for i = count + 1, #saves do
		UI.DeleteSavedGame(saves[i].file)
	end
end

local function HasNewerSave(a, b)
	return a.saves[1] ~= nil and (b.saves[1] == nil or IsNewerSave(a.saves[1], b.saves[1]))
end

-- The current folder is the one with the newest autosave.
function SentientSystems_FindAutosaveFolders(folder, onFound)
	local found = {}

	for _, name in ipairs(FOLDERS) do
		local path = folder .. "/" .. name

		SentientSystems_ListAutosaves(path, function(saves)
			found[#found + 1] = { path = path, saves = saves }

			if #found == #FOLDERS then
				table.sort(found, HasNewerSave)
				onFound(found[1], found[2])
			end
		end)
	end
end
