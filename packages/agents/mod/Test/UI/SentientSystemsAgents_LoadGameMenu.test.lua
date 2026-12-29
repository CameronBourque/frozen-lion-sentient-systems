local Game = require("Game")

local FOLDER = "C:/My Games/Saves/Sentient Systems/Local"

local env
local calls
local savePath
local shown
local showHandler
local cloudDisabled
local listed

local function LoadScreen()
	Game.run(env, "UI/SentientSystemsAgents_LoadGameMenu.lua")
end

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	calls = {}
	savePath = "C:/My Games/Saves/Single"
	shown = nil
	showHandler = nil
	cloudDisabled = false
	listed = {}

	env = Game.new()
	env.SaveLocations = { LOCAL_STORAGE = "local" }
	env.SaveTypes = { SINGLE_PLAYER = "single" }
	env.SaveLocationOptions = { NO_OPTIONS = 0 }
	env.ServerType = { SERVER_TYPE_STEAM = "steam", SERVER_TYPE_NONE = "none" }
	env.UI = {
		GetSaveLocationPath = function()
			return savePath
		end,
	}
	env.Network = {
		LoadGame = function(file, serverType)
			calls[#calls + 1] = { "LoadGame", file.Name, serverType }

			return true
		end,
		LeaveGame = function()
			return "the game's"
		end,
	}
	env.LuaEvents = {
		SentientSystemsAgents_LoadedGame = function()
			calls[#calls + 1] = { "LoadedGame" }
		end,
	}
	env.Controls = {
		CloudCheck = {
			SetDisabled = function(_, disabled)
				cloudDisabled = disabled
			end,
		},
	}
	env.ContextPtr = {
		SetShowHandler = function(_, handler)
			showHandler = handler
		end,
	}

	-- As in the game's LoadGameMenu.lua, which turns the cloud box on.
	function env.OnShow()
		cloudDisabled = false
		env.g_ShowAutoSaves = false
		env.InitializeDirectoryBrowsing()
		env.SetupFileList()
	end

	function env.SetupFileList()
		listed[#listed + 1] = { path = env.g_CurrentDirectoryPath, gameAutosaves = env.g_ShowAutoSaves }
	end

	function env.InitializeDirectoryBrowsing()
		env.g_CurrentDirectoryPath = ""
	end

	function env.OnFileListQueryResults(files, id)
		shown = { files = files, id = id }
	end
end)

describe("the lobby's load screen", function()
	it("opens on the mod's folder, with no cloud saves", function()
		LoadScreen()
		showHandler()
		showHandler()

		assert.equal(FOLDER, env.g_CurrentDirectoryPath)
		assert.is_true(cloudDisabled)
		assert.same({ path = FOLDER, gameAutosaves = false }, listed[#listed])
	end)

	it("lists the mod's autosaves while their box is checked", function()
		LoadScreen()
		showHandler()
		env.g_ShowAutoSaves = true
		env.SetupFileList()

		assert.same({ path = FOLDER .. "/auto", gameAutosaves = false }, listed[#listed])
		assert.is_true(env.g_ShowAutoSaves)

		env.g_ShowAutoSaves = false
		env.SetupFileList()

		assert.same({ path = FOLDER, gameAutosaves = false }, listed[#listed])
	end)

	it("loads a save as a hosted game, and then tells the lobby", function()
		LoadScreen()

		assert.is_true(env.Network.LoadGame({ Name = "turn 5" }, "none"))
		assert.same({ { "LoadGame", "turn 5", "steam" }, { "LoadedGame" } }, calls)
	end)

	it("keeps the game's other network calls", function()
		LoadScreen()

		assert.equal("the game's", env.Network.LeaveGame())
	end)

	it("leaves out the game's own quicksave", function()
		local ours = { Name = "quicksave", IsQuicksave = false }

		LoadScreen()
		env.OnFileListQueryResults({ { Name = "quicksave", IsQuicksave = true }, ours }, 7)

		assert.same({ files = { ours }, id = 7 }, shown)
	end)

	it("lists the game's own folder when there is no save folder", function()
		savePath = nil
		LoadScreen()

		assert.is_nil(showHandler)
		assert.same({ "SentientSystemsAgents found no save folder, so saves go to the game's own" }, env.printed)
	end)
end)
