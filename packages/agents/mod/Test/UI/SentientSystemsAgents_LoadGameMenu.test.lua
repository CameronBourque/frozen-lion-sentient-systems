local Game = require("Game")

local FOLDER = "C:/My Games/Saves/Sentient Systems/Local"

local env
local calls
local savePath
local shown
local showHandler
local cloudDisabled
local listed
local queries
local autosavesDisabled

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
	queries = {}
	autosavesDisabled = false

	env = Game.new()
	env.SaveLocations = { LOCAL_STORAGE = "local" }
	env.SaveTypes = { SINGLE_PLAYER = "single" }
	env.SaveLocationOptions = { NO_OPTIONS = 0, NORMAL = 1 }
	env.SaveFileTypes = { GAME_STATE = "state" }
	env.UI = {
		GetSaveLocationPath = function()
			return savePath
		end,
		QuerySaveGameList = function(_, _, _, _, path)
			queries[#queries + 1] = path

			return 100 + #queries
		end,
		CloseFileListQuery = function() end,
		-- A string of digits: docs/findings/tuner/autosaves.md
		GetSaveGameModificationTimeRaw = function(file)
			return string.format("%018d", file.time)
		end,
	}
	env.Network = {
		LeaveGame = function()
			return "the game's"
		end,
	}
	env.LuaEvents = {
		SentientSystemsAgents_LoadGame = function(file)
			calls[#calls + 1] = { "SentientSystemsAgents_LoadGame", file.Name }
		end,
	}
	env.Controls = {
		CloudCheck = {
			SetDisabled = function(_, disabled)
				cloudDisabled = disabled
			end,
		},
		AutoCheck = {
			SetDisabled = function(_, disabled)
				autosavesDisabled = disabled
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

	it("lists the current game's autosaves while their box is checked", function()
		LoadScreen()
		showHandler()
		assert.same({ FOLDER .. "/auto/1", FOLDER .. "/auto/2" }, queries)
		assert.is_true(autosavesDisabled)

		env.OnFileListQueryResults({ { Name = "AutoSave_0009.Civ6Save", time = 1 } }, 101)
		env.OnFileListQueryResults({ { Name = "AutoSave_0002.Civ6Save", time = 2 } }, 102)
		assert.is_false(autosavesDisabled)
		assert.is_nil(shown)

		env.g_ShowAutoSaves = true
		env.SetupFileList()

		assert.same({ path = FOLDER .. "/auto/2", gameAutosaves = false }, listed[#listed])
		assert.is_true(env.g_ShowAutoSaves)

		env.g_ShowAutoSaves = false
		env.SetupFileList()

		assert.same({ path = FOLDER, gameAutosaves = false }, listed[#listed])
	end)

	it("asks the main menu entry to load a save, whatever kind the game asks for", function()
		LoadScreen()

		env.Network.LoadGame({ Name = "turn 5" }, "none")
		assert.same({ { "SentientSystemsAgents_LoadGame", "turn 5" } }, calls)
	end)

	it("keeps the game's other network calls", function()
		LoadScreen()

		assert.equal("the game's", env.Network.LeaveGame())
	end)

	it("leaves out the game's own quicksave", function()
		local ours = { Name = "quicksave", IsQuicksave = false }

		LoadScreen()
		env.g_LastFileQueryRequestID = 7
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
