-- Pause menu save screen: docs/design/agents/slot-type/game-modes.md#saves

include("SaveGameMenu")

local FOLDER = "/Sentient Systems/Local"

local GameNetwork = Network
local ShowGameScreen = OnShow

-- The mod's folder sits beside the game's own Single folder.
local function FindFolder()
	local single = UI.GetSaveLocationPath(SaveLocations.LOCAL_STORAGE, SaveTypes.SINGLE_PLAYER, SaveLocationOptions.NO_OPTIONS)
	local saves = single and single:match("^(.+)/[^/]+/?$")

	return saves and saves .. FOLDER
end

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

local folder = FindFolder()

if folder then
	UseFolder(folder)
else
	print("SentientSystemsAgents found no save folder, so saves go to the game's own")
end
