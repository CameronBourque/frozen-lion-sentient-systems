-- Lobby load screen: docs/design/agents/slot-type/game-modes.md#saves

include("LoadGameMenu")
include("SentientSystemsAgents_SaveFolder")
include("SentientSystemsAgents_AutosaveFolders")

local GameNetwork = Network
local ShowGameFiles = OnFileListQueryResults

-- The main menu entry picks the kind of game, not the game's screen.
local function RequestLoad(file)
	LuaEvents.SentientSystemsAgents_LoadGame(file)
end

Network = setmetatable({ LoadGame = RequestLoad }, { __index = GameNetwork })

-- The game adds its own quicksave: docs/findings/lua/save-screens.md
function OnFileListQueryResults(files, id)
	SentientSystems_TakeAutosaveList(files, id)

	if id ~= g_LastFileQueryRequestID then
		return
	end

	local ours = {}

	for _, file in ipairs(files) do
		if not file.IsQuicksave then
			ours[#ours + 1] = file
		end
	end

	ShowGameFiles(ours, id)
end

local folder = SentientSystems_GetSaveFolder()

if folder then
	SentientSystems_UseSaveFolder(folder)

	local ListFiles = SetupFileList
	local ShowSaveFolder = OnShow
	local autosaveFolder

	-- With its box checked, the game would ask for its own autosaves.
	function SetupFileList()
		local isAutosaves = g_ShowAutoSaves

		g_CurrentDirectoryPath = isAutosaves and autosaveFolder or folder
		g_ShowAutoSaves = false
		ListFiles()
		g_ShowAutoSaves = isAutosaves
	end

	ContextPtr:SetShowHandler(function()
		ShowSaveFolder()
		Controls.AutoCheck:SetDisabled(true)
		SentientSystems_FindAutosaveFolders(folder, function(current)
			autosaveFolder = current.path
			Controls.AutoCheck:SetDisabled(false)
		end)
	end)
end
