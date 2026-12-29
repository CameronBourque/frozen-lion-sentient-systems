local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"

local env
local setting
local writes
local savePath
local handlers

local function Event(name)
	return {
		Add = function(handler)
			handlers[name] = handler
		end,
	}
end

local function LoadScript()
	Game.run(env, "UI/SentientSystemsAgents_AutosaveSwitch.lua")
end

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	setting = 5
	writes = 0
	savePath = "C:/My Games/Saves/Single"
	handlers = {}

	env = Game.new()
	env.SaveLocations = { LOCAL_STORAGE = "local" }
	env.SaveTypes = { SINGLE_PLAYER = "single" }
	env.SaveLocationOptions = { NO_OPTIONS = 0 }
	env.UI = {
		GetSaveLocationPath = function()
			return savePath
		end,
	}
	env.Options = {
		GetUserOption = function(group, option)
			assert.same({ "Gameplay", "AutoSaveFrequency" }, { group, option })

			return setting
		end,
		SetUserOption = function(group, option, value)
			assert.same({ "Gameplay", "AutoSaveFrequency" }, { group, option })
			setting = value
			writes = writes + 1
		end,
	}
	env.LuaEvents = {
		InGameTopOptionsMenu_Show = Event("openMenu"),
		InGameTopOptionsMenu_Close = Event("closeMenu"),
	}
	env.Events = {
		LeaveGameComplete = Event("leave"),
		ExitToMainMenu = Event("exit"),
		UserConfirmedClose = Event("quit"),
	}
end)

describe("the game's autosave in a game from the lobby", function()
	it("is off, with the player's setting kept in the value", function()
		LoadScript()

		assert.equal(900005, setting)
	end)

	for _, way in ipairs({ "leave", "exit", "quit" }) do
		it("is put back once on the way out: " .. way, function()
			LoadScript()
			handlers[way]()
			assert.equal(5, setting)

			handlers.leave()
			assert.equal(5, setting)
		end)
	end

	it("shows the player's setting while the pause menu is open", function()
		LoadScript()
		handlers.openMenu()
		assert.equal(5, setting)

		handlers.closeMenu()
		assert.equal(900005, setting)
	end)

	it("keeps a setting that the player changes in the pause menu", function()
		LoadScript()
		handlers.openMenu()
		setting = 10
		handlers.closeMenu()
		assert.equal(900010, setting)

		handlers.exit()
		assert.equal(10, setting)
	end)

	it("stays as it is when the player has it off already", function()
		setting = 999999
		LoadScript()
		handlers.exit()

		assert.equal(999999, setting)
		assert.equal(0, writes)
	end)

	it("stays off when a crash left it off", function()
		setting = 900005
		LoadScript()
		assert.equal(900005, setting)

		handlers.exit()
		assert.equal(5, setting)
	end)

	it("stays on when the mod has no save folder", function()
		savePath = nil
		LoadScript()

		assert.equal(5, setting)
		assert.same({}, handlers)
	end)
end)

describe("the switch's script", function()
	it("loads only in a game from the lobby", function()
		local file = assert(io.open(MODINFO))
		local text = file:read("*a")

		file:close()

		assert.is_truthy(text:find('<AddUserInterfaces id="SentientSystemsAgents_AutosaveSwitch" criteria="SentientSystemsAgents_FromLobby">', 1, true))
	end)
end)
