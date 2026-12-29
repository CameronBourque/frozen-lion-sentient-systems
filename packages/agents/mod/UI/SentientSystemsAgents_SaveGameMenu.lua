-- Pause menu save screen: docs/design/agents/slot-type/game-modes.md#saves

include("SaveGameMenu")
include("SentientSystemsAgents_SaveFolder")

local GameNetwork = Network
local folder = SentientSystems_GetSaveFolder()

-- A file picked from the list has its path already.
local function SaveInFolder(file)
	file.Path = file.Path or folder .. "/" .. file.Name

	return GameNetwork.SaveGame(file)
end

if folder then
	local ShowSaveFiles = OnFileListQueryResults

	-- The autosave script asks for lists too, and each one comes here.
	function OnFileListQueryResults(files, id)
		if id == g_LastFileQueryRequestID then
			ShowSaveFiles(files, id)
		end
	end

	SentientSystems_UseSaveFolder(folder)
	Network = setmetatable({ SaveGame = SaveInFolder }, { __index = GameNetwork })
end
