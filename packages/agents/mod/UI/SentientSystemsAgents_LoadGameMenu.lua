-- Lobby load screen: docs/design/agents/slot-type/game-modes.md#saves

include("LoadGameMenu")
include("SentientSystemsAgents_SaveFolder")

local GameNetwork = Network
local ShowGameFiles = OnFileListQueryResults

-- As the lobby hosts a new game, so the agents keep their human seats.
local function LoadHostedGame(file)
	local loaded = GameNetwork.LoadGame(file, ServerType.SERVER_TYPE_STEAM)

	LuaEvents.SentientSystemsAgents_LoadedGame()

	return loaded
end

Network = setmetatable({ LoadGame = LoadHostedGame }, { __index = GameNetwork })

-- The game adds its own quicksave: docs/findings/lua/save-screens.md
function OnFileListQueryResults(files, id)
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

	local ShowSaveFolder = OnShow

	-- The box lists the game's own autosaves.
	ContextPtr:SetShowHandler(function()
		ShowSaveFolder()
		Controls.AutoCheck:SetHide(true)
	end)
end
