local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"
local FOLDER = "C:/My Games/Saves/Sentient Systems/Local/auto/"
local AUTOSAVE = 4

local env
local saved
local savePath
local turn
local frequency
local keepCount
local isLoaded
local disk
local queries
local closed
local deleted
local beginTurn
local completeSave
local answerList

local function LoadScript()
	Game.run(env, "UI/SentientSystemsAgents_Autosave.lua")
end

local function AnswerQueries()
	local waiting = queries

	queries = {}

	for _, query in ipairs(waiting) do
		answerList(disk[query.path] or {}, query.id)
	end
end

local function PlayTurn(current)
	turn = current
	beginTurn(0, true)
	AnswerQueries()
	completeSave(0, "single", 0, 0)
	AnswerQueries()
end

local function GetSavedPaths()
	local paths = {}

	for i, file in ipairs(saved) do
		paths[i] = file.Path
	end

	return paths
end

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	saved = {}
	savePath = "C:/My Games/Saves/Single"
	turn = 7
	frequency = 1
	keepCount = 999999
	isLoaded = false
	disk = {}
	queries = {}
	closed = {}
	deleted = {}
	beginTurn = nil
	completeSave = nil
	answerList = nil

	local lastID = 0

	env = Game.new()
	env.SaveLocations = { LOCAL_STORAGE = "local" }
	env.SaveTypes = { SINGLE_PLAYER = "single" }
	env.SaveLocationOptions = { NO_OPTIONS = 0, NORMAL = 1, AUTOSAVE = AUTOSAVE }
	env.SaveFileTypes = { GAME_STATE = "state" }
	env.UI = {
		GetSaveLocationPath = function()
			return savePath
		end,
		QuerySaveGameList = function(location, saveType, options, fileType, path)
			assert.same({ "local", "single", 1, "state" }, { location, saveType, options, fileType })
			lastID = lastID + 1
			queries[#queries + 1] = { id = lastID, path = path }

			return lastID
		end,
		CloseFileListQuery = function(id)
			closed[#closed + 1] = id
		end,
		-- A string of digits: docs/findings/tuner/autosaves.md
		GetSaveGameModificationTimeRaw = function(file)
			return string.format("%018d", file.time)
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
		PlayTurn(7)

		assert.equal(1, #saved)
		assert.equal("AutoSave_0007", saved[1].Name)
		assert.is_truthy(saved[1].Path:find("^" .. FOLDER .. "[12]/AutoSave_0007$"))
		assert.equal("single", saved[1].Type)
		assert.is_false(saved[1].IsAutosave)
	end)

	it("isn't saved when your turn begins again", function()
		LoadScript()
		beginTurn(0, false)
		AnswerQueries()

		assert.same({}, saved)
	end)

	it("isn't saved again for the turn that a save was loaded on", function()
		isLoaded = true
		LoadScript()
		PlayTurn(7)
		PlayTurn(8)

		assert.equal(1, #saved)
		assert.equal("AutoSave_0008", saved[1].Name)
	end)

	it("isn't saved when another player's turn begins", function()
		LoadScript()
		beginTurn(1, true)
		AnswerQueries()

		assert.same({}, saved)
	end)

	it("is saved as often as the player's setting says", function()
		frequency = 5
		LoadScript()

		for current = 1, 11 do
			PlayTurn(current)
		end

		assert.equal(2, #saved)
		assert.equal("AutoSave_0005", saved[1].Name)
		assert.equal("AutoSave_0010", saved[2].Name)
	end)

	it("follows the player's setting while the game's autosave is off", function()
		frequency = 900005
		LoadScript()

		for current = 1, 11 do
			PlayTurn(current)
		end

		assert.equal(2, #saved)
	end)

	it("isn't saved when the player's setting is off", function()
		frequency = 999999
		LoadScript()
		PlayTurn(7)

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
		PlayTurn(7)

		assert.same({ "[SENTIENTSYSTEMS] ERROR TakeAutosaveList disk full" }, env.printed)
	end)
end)

describe("the autosave folders", function()
	before_each(function()
		disk = {
			[FOLDER .. "1"] = { { Name = "AutoSave_0009.Civ6Save", time = 50 }, { Name = "AutoSave_0008.Civ6Save", time = 90 } },
			[FOLDER .. "2"] = { { Name = "AutoSave_0030.Civ6Save", time = 20 }, { Name = "AutoSave_0031.Civ6Save", time = 30 } },
		}
	end)

	it("keep the last game's autosaves, and drop those of the game before", function()
		LoadScript()
		PlayTurn(1)
		PlayTurn(2)

		assert.same({ FOLDER .. "2/AutoSave_0001", FOLDER .. "2/AutoSave_0002" }, GetSavedPaths())
		assert.same({ "AutoSave_0031.Civ6Save", "AutoSave_0030.Civ6Save" }, deleted)
	end)

	it("swap whichever one is newer", function()
		disk[FOLDER .. "1"], disk[FOLDER .. "2"] = disk[FOLDER .. "2"], disk[FOLDER .. "1"]
		LoadScript()
		PlayTurn(1)

		assert.same({ FOLDER .. "1/AutoSave_0001" }, GetSavedPaths())
	end)

	it("leave an only folder alone", function()
		disk[FOLDER .. "2"] = nil
		LoadScript()
		PlayTurn(1)

		assert.same({ FOLDER .. "2/AutoSave_0001" }, GetSavedPaths())
		assert.same({}, deleted)
	end)

	it("stay as they are after a load, which goes on in the newest", function()
		isLoaded = true
		LoadScript()
		PlayTurn(7)
		PlayTurn(8)

		assert.same({ FOLDER .. "1/AutoSave_0008" }, GetSavedPaths())
		assert.same({}, deleted)
	end)

	it("don't change until the first autosave", function()
		frequency = 5
		LoadScript()
		PlayTurn(1)

		assert.same({}, deleted)
	end)
end)

describe("the old autosaves", function()
	local function AutosaveWith(files)
		isLoaded = true
		disk[FOLDER .. "1"] = files
		LoadScript()
		PlayTurn(8)
	end

	it("are deleted past the player's count, the oldest by date and not by turn", function()
		keepCount = 2
		turn = 7
		AutosaveWith({
			{ Name = "AutoSave_0099.Civ6Save", time = 1 },
			{ Name = "AutoSave_0007.Civ6Save", time = 4 },
			{ Name = "AutoSave_0100.Civ6Save", time = 2 },
			{ Name = "AutoSave_0006.Civ6Save", time = 3 },
		})

		assert.same({ "AutoSave_0100.Civ6Save", "AutoSave_0099.Civ6Save" }, deleted)
		assert.equal(3, #closed)
	end)

	it("stay when the mod didn't name them", function()
		keepCount = 1
		AutosaveWith({
			{ Name = "AutoSave_0007.Civ6Save", time = 9 },
			{ Name = "my AutoSave_0001.Civ6Save", time = 1 },
			{ Name = "turn 5.Civ6Save", time = 2 },
		})

		assert.same({}, deleted)
	end)

	it("stay when the player keeps them all", function()
		AutosaveWith({ { Name = "AutoSave_0001.Civ6Save", time = 1 }, { Name = "AutoSave_0002.Civ6Save", time = 2 } })

		assert.same({}, deleted)
	end)

	it("aren't listed after any other save", function()
		LoadScript()
		completeSave(0, "single", 0, 0)
		assert.same({}, queries)

		beginTurn(0, true)
		AnswerQueries()
		completeSave(0, "multi", AUTOSAVE, 0)
		assert.same({}, queries)
	end)

	it("aren't listed when the autosave is refused", function()
		env.Network.SaveGame = function()
			return false
		end
		LoadScript()
		beginTurn(0, true)
		AnswerQueries()
		completeSave(0, "single", 0, 0)

		assert.same({}, queries)
	end)

	it("aren't deleted from a list that another script asked for", function()
		keepCount = 0
		LoadScript()
		PlayTurn(1)
		answerList({ { Name = "AutoSave_0001.Civ6Save", time = 1 } }, 99)

		assert.same({}, deleted)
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
