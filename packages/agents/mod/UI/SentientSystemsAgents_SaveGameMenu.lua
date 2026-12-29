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
	SentientSystems_UseSaveFolder(folder)
	Network = setmetatable({ SaveGame = SaveInFolder }, { __index = GameNetwork })
end
