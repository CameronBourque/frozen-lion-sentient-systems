local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"

local env
local saved
local savePath
local turn
local frequency
local isLoaded
local beginTurn
local completeSave
local answerList
local keepCount
local queries
local closed
local deleted

local FOLDER = "C:/My Games/Saves/Sentient Systems/Local/auto"
local AUTOSAVE = 4

local function LoadScript()
	Game.run(env, "UI/SentientSystemsAgents_Autosave.lua")
end

local function AnswerWith(files, id)
	LoadScript()
	beginTurn(0, true)
	completeSave(0, "single", 0, 0)
	answerList(files, id or 1)
end

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	saved = {}
	savePath = "C:/My Games/Saves/Single"
	turn = 7
	frequency = 1
	isLoaded = false
	beginTurn = nil
	completeSave = nil
	answerList = nil
	keepCount = 2
	queries = {}
	closed = {}
	deleted = {}

	env = Game.new()
	env.SaveLocations = { LOCAL_STORAGE = "local" }
	env.SaveTypes = { SINGLE_PLAYER = "single" }
	env.SaveLocationOptions = { NO_OPTIONS = 0, NORMAL = 1, AUTOSAVE = AUTOSAVE }
	env.SaveFileTypes = { GAME_STATE = "state" }
	env.UI = {
		GetSaveLocationPath = function()
			return savePath
		end,
		QuerySaveGameList = function(...)
			queries[#queries + 1] = { ... }

			return #queries
		end,
		CloseFileListQuery = function(id)
			closed[#closed + 1] = id
		end,
		GetSaveGameModificationTimeRaw = function(file)
			return file.time
		end,
		DeleteSavedGame = function(file)
			deleted[#deleted + 1] = file.Name
		end,
	}
	env.Network = {
		SaveGame = function(file)
			saved[#saved + 1] = file

			return true
		end,
	}
	env.Game = {
		GetCurrentGameTurn = function()
			return turn
		end,
	}
	env.GameConfiguration = {
		IsSavedGame = function()
			return isLoaded
		end,
		GetValue = function(key)
			return key == "GAME_SYNC_RANDOM_SEED" and 1234 or nil
		end,
	}
	env.Options = {
		GetUserOption = function(group, option)
			return group == "Gameplay" and ({ AutoSaveFrequency = frequency, AutoSaveKeepCount = keepCount })[option] or nil
		end,
	}
	env.Events = {
		PlayerTurnActivated = {
			Add = function(handler)
				beginTurn = handler
			end,
		},
		SaveComplete = {
			Add = function(handler)
				completeSave = handler
			end,
		},
	}
	env.LuaEvents = {
		FileListQueryResults = {
			Add = function(handler)
				answerList = handler
			end,
		},
	}
end)

describe("an autosave", function()
	it("is saved in the mod's folder when your turn begins", function()
		LoadScript()
		beginTurn(0, true)

		assert.same({
			{
				Name = "AutoSave_1234_0007",
				Path = "C:/My Games/Saves/Sentient Systems/Local/auto/AutoSave_1234_0007",
				Location = "local",
				Type = "single",
				IsAutosave = false,
				IsQuicksave = false,
			},
		}, saved)
	end)

	it("isn't saved when your turn begins again", function()
		LoadScript()
		beginTurn(0, false)

		assert.same({}, saved)
	end)

	it("isn't saved again for the turn that a save was loaded on", function()
		isLoaded = true
		LoadScript()
		beginTurn(0, true)
		turn = 8
		beginTurn(0, true)

		assert.equal(1, #saved)
		assert.equal("AutoSave_1234_0008", saved[1].Name)
	end)

	it("isn't saved when another player's turn begins", function()
		LoadScript()
		beginTurn(1, true)

		assert.same({}, saved)
	end)

	it("is saved as often as the player's setting says", function()
		frequency = 5
		LoadScript()

		for current = 1, 11 do
			turn = current
			beginTurn(0, true)
		end

		assert.equal(2, #saved)
		assert.equal("AutoSave_1234_0005", saved[1].Name)
		assert.equal("AutoSave_1234_0010", saved[2].Name)
	end)

	it("isn't saved when the player's setting is off", function()
		frequency = 999999
		LoadScript()
		beginTurn(0, true)

		assert.same({}, saved)
	end)

	it("isn't saved when there is no save folder", function()
		savePath = nil
		LoadScript()

		assert.is_nil(beginTurn)
		assert.same({ "SentientSystemsAgents found no save folder, so saves go to the game's own" }, env.printed)
	end)

	it("reports an error to the bridge when the save fails", function()
		env.Network.SaveGame = function()
			error("disk full", 0)
		end
		LoadScript()
		beginTurn(0, true)

		assert.same({ "[SENTIENTSYSTEMS] ERROR AutosaveTurn disk full" }, env.printed)
	end)
end)

describe("the old autosaves", function()
	it("are listed from the mod's folder once an autosave is written", function()
		LoadScript()
		beginTurn(0, true)
		assert.same({}, queries)

		completeSave(0, "single", 0, 0)
		completeSave(0, "single", 0, 0)

		assert.same({ { "local", "single", 1, "state", FOLDER } }, queries)
	end)

	it("aren't listed after any other save", function()
		LoadScript()
		completeSave(0, "single", 0, 0)
		beginTurn(0, true)
		completeSave(0, "multi", AUTOSAVE, 0)

		assert.same({}, queries)
	end)

	it("aren't listed when the autosave is refused", function()
		env.Network.SaveGame = function()
			return false
		end
		LoadScript()
		beginTurn(0, true)
		completeSave(0, "single", 0, 0)

		assert.same({}, queries)
	end)

	it("are deleted past the player's count, the oldest by date and not by turn", function()
		AnswerWith({
			{ Name = "AutoSave_1234_0099.Civ6Save", time = 1 },
			{ Name = "AutoSave_1234_0007.Civ6Save", time = 4 },
			{ Name = "AutoSave_1234_0100.Civ6Save", time = 2 },
			{ Name = "AutoSave_1234_0006.Civ6Save", time = 3 },
		})

		assert.same({ "AutoSave_1234_0100.Civ6Save", "AutoSave_1234_0099.Civ6Save" }, deleted)
		assert.same({ 1 }, closed)
	end)

	it("stay when they are another game's", function()
		keepCount = 1
		AnswerWith({
			{ Name = "AutoSave_1234_0007.Civ6Save", time = 9 },
			{ Name = "AutoSave_12345_0003.Civ6Save", time = 1 },
			{ Name = "AutoSave_99_0002.Civ6Save", time = 2 },
			{ Name = "my AutoSave_1234_0001.Civ6Save", time = 3 },
		})

		assert.same({}, deleted)
	end)

	it("stay when the player keeps them all", function()
		keepCount = 999999
		AnswerWith({
			{ Name = "AutoSave_1234_0001.Civ6Save", time = 1 },
			{ Name = "AutoSave_1234_0002.Civ6Save", time = 2 },
		})

		assert.same({}, deleted)
	end)

	it("aren't deleted from a list that another script asked for", function()
		keepCount = 1
		AnswerWith({
			{ Name = "AutoSave_1234_0001.Civ6Save", time = 1 },
			{ Name = "AutoSave_1234_0002.Civ6Save", time = 2 },
		}, 8)

		assert.same({}, deleted)
		assert.same({}, closed)
	end)
end)

describe("the autosave script", function()
	it("loads only in a game from the lobby", function()
		local file = assert(io.open(MODINFO))
		local text = file:read("*a")

		file:close()

		assert.is_truthy(text:find('<AddUserInterfaces id="SentientSystemsAgents_Autosave" criteria="SentientSystemsAgents_FromLobby">', 1, true))
	end)
end)
