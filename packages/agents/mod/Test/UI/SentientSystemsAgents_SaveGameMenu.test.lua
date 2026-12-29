local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"
local FOLDER = "C:/My Games/Saves/Sentient Systems/Local"

local env
local saved
local showHandler
local savePath
local cloudDisabled
local shown

local function LoadScreen()
	Game.run(env, "UI/SentientSystemsAgents_SaveGameMenu.lua")
end

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	saved = {}
	showHandler = nil
	savePath = "C:/My Games/Saves/Single"
	cloudDisabled = false
	shown = {}

	env = Game.new()
	env.SaveLocations = { LOCAL_STORAGE = "local" }
	env.SaveTypes = { SINGLE_PLAYER = "single" }
	env.SaveLocationOptions = { NO_OPTIONS = 0 }
	env.UI = {
		GetSaveLocationPath = function(location, saveType, options)
			assert.same({ "local", "single", 0 }, { location, saveType, options })

			return savePath
		end,
	}
	env.Network = {
		SaveGame = function(file)
			saved[#saved + 1] = file

			return true
		end,
		IsInSession = function()
			return "the game's"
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

	-- As in the game's SaveGameMenu.lua, which turns the box on by itself.
	function env.OnShow()
		cloudDisabled = false
		env.InitializeDirectoryBrowsing()
	end

	function env.InitializeDirectoryBrowsing()
		env.g_CurrentDirectoryPath = ""
	end

	function env.OnFileListQueryResults(files, id)
		shown[#shown + 1] = { files = files, id = id }
	end
end)

describe("the save screen", function()
	it("opens on the mod's folder", function()
		LoadScreen()
		showHandler()

		assert.equal(FOLDER, env.g_CurrentDirectoryPath)
		assert.same({}, env.g_CurrentDirectorySegments)
		assert.is_false(env.g_DontUpdateFileName)
	end)

	it("saves a new file there", function()
		LoadScreen()

		assert.is_true(env.Network.SaveGame({ Name = "turn 5", Type = "multi" }))
		assert.same({ { Name = "turn 5", Type = "multi", Path = FOLDER .. "/turn 5" } }, saved)
	end)

	it("writes over the file that you picked", function()
		LoadScreen()
		env.Network.SaveGame({ Name = "turn 5.Civ6Save", Path = FOLDER .. "/turn 5.Civ6Save" })

		assert.equal(FOLDER .. "/turn 5.Civ6Save", saved[1].Path)
	end)

	it("keeps the game's other network calls", function()
		LoadScreen()

		assert.equal("the game's", env.Network.IsInSession())
	end)

	it("turns off the cloud box each time it shows", function()
		LoadScreen()
		showHandler()
		showHandler()

		assert.is_true(cloudDisabled)
	end)

	it("shows only the list that it asked for", function()
		LoadScreen()
		env.g_LastFileQueryRequestID = 4
		env.OnFileListQueryResults({ "an autosave" }, 5)
		env.OnFileListQueryResults({ "a save" }, 4)

		assert.same({ { files = { "a save" }, id = 4 } }, shown)
	end)

	it("finds the folder when the path ends in a slash", function()
		savePath = "C:/My Games/Saves/Single/"
		LoadScreen()
		showHandler()

		assert.equal(FOLDER, env.g_CurrentDirectoryPath)
	end)

	it("stays the game's own when there is no save folder", function()
		local gameNetwork = env.Network

		savePath = nil
		LoadScreen()

		assert.equal(gameNetwork, env.Network)
		assert.is_nil(showHandler)
		assert.same({ "SentientSystemsAgents found no save folder, so saves go to the game's own" }, env.printed)
	end)
end)

describe("the condition on the save screen", function()
	local function ReadFile(path)
		local file = assert(io.open(path))
		local text = file:read("*a")

		file:close()

		return text
	end

	it("holds for each turn style that the lobby offers", function()
		local criteria = ReadFile(MODINFO):match('<Criteria id="SentientSystemsAgents_FromLobby" any="1">(.-)</Criteria>')
		local setup = ReadFile("packages/agents/mod/Data/SentientSystemsAgents_Setup.sql")
		local matched = {}
		local offered = {}

		for value in criteria:gmatch("<Value>(.-)</Value>") do
			matched[value] = true
		end

		for value in setup:gmatch("TURNMODE_%u+") do
			offered[value] = true
		end

		assert.is_not_nil(next(offered))
		assert.same(offered, matched)
	end)

	it("is set on the replaced script", function()
		local action = ReadFile(MODINFO):match("<ReplaceUIScript (.-)</ReplaceUIScript>")

		assert.is_truthy(action:find('criteria="SentientSystemsAgents_FromLobby"', 1, true))
		assert.is_truthy(action:find("<LuaContext>SaveGameMenu</LuaContext>", 1, true))
		assert.is_truthy(action:find("<LuaReplace>UI/SentientSystemsAgents_SaveGameMenu.lua</LuaReplace>", 1, true))
	end)
end)
