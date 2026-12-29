-- Pause menu save screen: docs/design/agents/slot-type/game-modes.md#saves

include("SaveGameMenu")
include("SentientSystemsAgents_SaveFolder")

local GameNetwork = Network
local ShowGameScreen = OnShow

local function UseFolder(folder)
	function InitializeDirectoryBrowsing()
		g_CurrentDirectoryPath = folder
		g_CurrentDirectorySegments = {}
		g_DontUpdateFileName = false
	end

	-- A file picked from the list has its path already.
	local function SaveGame(file)
		file.Path = file.Path or folder .. "/" .. file.Name

		return GameNetwork.SaveGame(file)
	end

	Network = setmetatable({ SaveGame = SaveGame }, { __index = GameNetwork })

	-- A cloud save has no folder: docs/findings/lua/save-screens.md
	ContextPtr:SetShowHandler(function()
		ShowGameScreen()
		Controls.CloudCheck:SetDisabled(true)
	end)
end

local folder = SentientSystems_GetSaveFolder()

if folder then
	UseFolder(folder)
end
