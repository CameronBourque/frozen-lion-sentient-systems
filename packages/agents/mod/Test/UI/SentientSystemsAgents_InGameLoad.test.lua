local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"

local env
local cache
local exits
local onLoad
local shutdown

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	cache = {}
	exits = 0
	onLoad = nil
	env = Game.new()
	env.Events = {
		ExitToMainMenu = function()
			exits = exits + 1
		end,
	}
	env.LuaEvents = {
		GameDebug_AddValue = function(name, key, value)
			cache[name] = cache[name] or {}
			cache[name][key] = value
		end,
		SentientSystemsAgents_LoadGame = {
			Add = function(handler)
				onLoad = handler
			end,
			Remove = function(handler)
				assert.equal(onLoad, handler)

				onLoad = nil
			end,
		},
	}
	env.ContextPtr = {
		SetShutdown = function(_, handler)
			shutdown = handler
		end,
	}
	Game.run(env, "UI/SentientSystemsAgents_InGameLoad.lua")
end)

describe("a load in a game", function()
	it("keeps the save for the main menu, and exits to it", function()
		local file = { Name = "turn 5" }

		onLoad(file)

		assert.same({ SentientSystemsAgents_PendingLoad = { file = file } }, cache)
		assert.equal(1, exits)
	end)

	it("stays in the game when the save can't be kept, and reports the error", function()
		env.LuaEvents.GameDebug_AddValue = function()
			error("no cache", 0)
		end
		onLoad({})

		assert.equal(0, exits)
		assert.same({ "[SENTIENTSYSTEMS] ERROR HandOverLoad no cache" }, env.printed)
	end)

	it("isn't handled once the game closes", function()
		shutdown()

		assert.is_nil(onLoad)
	end)

	it("changes only the games from the lobby", function()
		local file = assert(io.open(MODINFO))
		local text = file:read("*a")

		file:close()

		for _, action in ipairs({ "ReplaceUIScript id=\"SentientSystemsAgents_LoadGameMenu\"", "AddUserInterfaces id=\"SentientSystemsAgents_InGameLoad\"" }) do
			assert.is_truthy(text:find("<" .. action .. " criteria=\"SentientSystemsAgents_FromLobby\">", 1, true))
		end
	end)
end)
