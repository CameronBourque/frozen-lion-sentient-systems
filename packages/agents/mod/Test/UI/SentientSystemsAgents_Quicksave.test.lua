local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"
local QUICKSAVE = 2

local env
local saved
local savePath
local onSave

local function LoadScript()
	Game.run(env, "UI/SentientSystemsAgents_Quicksave.lua")
end

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	saved = {}
	savePath = "C:/My Games/Saves/Single"
	onSave = nil

	env = Game.new()
	env.SaveLocations = { LOCAL_STORAGE = "local" }
	env.SaveTypes = { SINGLE_PLAYER = "single" }
	env.SaveLocationOptions = { NO_OPTIONS = 0, QUICKSAVE = QUICKSAVE }
	env.UI = {
		GetSaveLocationPath = function()
			return savePath
		end,
	}
	env.Network = {
		SaveGame = function(file)
			saved[#saved + 1] = file

			return true
		end,
	}
	env.Events = {
		SaveComplete = {
			Add = function(handler)
				onSave = handler
			end,
		},
	}
end)

describe("a quicksave", function()
	it("is saved again in the mod's folder", function()
		LoadScript()
		onSave(0, "multi", QUICKSAVE, 0)

		assert.same({
			{
				Name = "quicksave",
				Path = "C:/My Games/Saves/Sentient Systems/Local/quicksave",
				Location = "local",
				Type = "multi",
				IsAutosave = false,
				IsQuicksave = false,
			},
		}, saved)
	end)

	it("isn't saved again for the other saves, its own copy too", function()
		LoadScript()
		onSave(0, "multi", 0, 0)

		assert.same({}, saved)
	end)

	it("stays the game's own when there is no save folder", function()
		savePath = nil
		LoadScript()

		assert.is_nil(onSave)
		assert.same({ "SentientSystemsAgents found no save folder, so saves go to the game's own" }, env.printed)
	end)

	it("reports an error to the bridge when the save fails", function()
		env.Network.SaveGame = function()
			error("disk full", 0)
		end
		LoadScript()
		onSave(0, "multi", QUICKSAVE, 0)

		assert.same({ "[SENTIENTSYSTEMS] ERROR CopyQuicksave disk full" }, env.printed)
	end)
end)

describe("the quicksave script", function()
	it("loads only in a game from the lobby", function()
		local file = assert(io.open(MODINFO))
		local text = file:read("*a")

		file:close()

		assert.is_truthy(text:find('<AddUserInterfaces id="SentientSystemsAgents_Quicksave" criteria="SentientSystemsAgents_FromLobby">', 1, true))
	end)
end)
