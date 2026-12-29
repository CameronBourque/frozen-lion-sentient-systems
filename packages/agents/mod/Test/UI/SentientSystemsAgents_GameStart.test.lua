local Game = require("Game")

local env
local calls
local inSession
local refused
local handlers
local cache

local function Event(name)
	return setmetatable({
		Add = function(handler)
			assert.is_nil(handlers[name])

			handlers[name] = handler
		end,
		Remove = function(handler)
			assert.equal(handlers[name], handler)

			handlers[name] = nil
		end,
	}, {
		__call = function(_, ...)
			handlers[name](...)
		end,
	})
end

local function Configure(success)
	env.Events.FinishedGameplayContentConfigure({ Success = success })
end

local function CountLaunches()
	local count = 0

	for _, call in ipairs(calls) do
		if call[1] == "LaunchGame" then
			count = count + 1
		end
	end

	return count
end

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	calls = {}
	inSession = false
	refused = false
	handlers = {}
	cache = {}
	env = Game.new()
	env.GameModeTypes = { INTERNET = "internet" }
	env.GameConfiguration = {
		SetToDefaults = function(mode)
			calls[#calls + 1] = { "SetToDefaults", mode }
		end,
	}
	env.ServerType = { SERVER_TYPE_STEAM = "steam" }
	env.Network = {
		IsInSession = function()
			return inSession
		end,
		HostGame = function(serverType)
			calls[#calls + 1] = { "HostGame", serverType }
			inSession = not refused
		end,
		LoadGame = function(file, serverType)
			calls[#calls + 1] = { "LoadGame", file, serverType }
			inSession = not refused
		end,
		LaunchGame = function()
			calls[#calls + 1] = { "LaunchGame" }
		end,
		LeaveGame = function()
			calls[#calls + 1] = { "LeaveGame" }
		end,
	}
	env.Events = { FinishedGameplayContentConfigure = Event("configured") }
	env.LuaEvents = {
		SentientSystemsAgents_HostGame = Event("host"),
		SentientSystemsAgents_LoadGame = Event("load"),
		UpdateFiraxisLiveState = Event("menu shown"),
		GameDebug_Return = Event("cache read"),
		-- As in the game's DebugHotloadCache.lua.
		GameDebug_AddValue = function(name, key, value)
			cache[name] = cache[name] or {}
			cache[name][key] = value
		end,
		GameDebug_GetValues = function(name)
			assert.is_truthy(cache[name])
			env.LuaEvents.GameDebug_Return("another script's", { file = "another file" })
			env.LuaEvents.GameDebug_Return(name, cache[name])
		end,
	}
	Game.run(env, "UI/SentientSystemsAgents_GameStart.lua")
	env.SentientSystems_ListenForStarts()
end)

describe("a game start", function()
	it("hosts a new game, and launches it once it is configured", function()
		env.LuaEvents.SentientSystemsAgents_HostGame()
		assert.same({ { "HostGame", "steam" } }, calls)

		Configure(true)
		assert.same({ { "HostGame", "steam" }, { "LaunchGame" } }, calls)
	end)

	it("loads a save as a hosted game, and launches it once it is configured", function()
		local file = { Name = "turn 5" }

		env.LuaEvents.SentientSystemsAgents_LoadGame(file)
		assert.same({ { "LoadGame", file, "steam" } }, calls)

		Configure(true)
		assert.equal(1, CountLaunches())
	end)

	it("makes the game forget a save that it refused", function()
		refused = true
		env.LuaEvents.SentientSystemsAgents_LoadGame({})

		assert.same({ "LeaveGame" }, calls[2])
	end)

	it("launches only once", function()
		env.LuaEvents.SentientSystemsAgents_HostGame()
		Configure(true)
		Configure(true)

		assert.equal(1, CountLaunches())
	end)

	it("doesn't launch when the configuration failed", function()
		env.LuaEvents.SentientSystemsAgents_HostGame()
		Configure(false)

		assert.equal(0, CountLaunches())
	end)

	it("doesn't launch after the session ended", function()
		env.LuaEvents.SentientSystemsAgents_HostGame()
		inSession = false
		Configure(true)

		assert.equal(0, CountLaunches())
	end)

	it("doesn't launch a game that another screen hosted", function()
		inSession = true
		Configure(true)

		assert.same({}, calls)
	end)

	for _, start in ipairs({ "HostGame", "LoadGame" }) do
		it("doesn't launch another game after a refused " .. start .. ", and can start again", function()
			refused = true
			env.LuaEvents["SentientSystemsAgents_" .. start]({})
			inSession = true
			Configure(true)
			assert.equal(0, CountLaunches())

			refused = false
			env.LuaEvents["SentientSystemsAgents_" .. start]({})
			Configure(true)
			assert.equal(1, CountLaunches())
		end)
	end

	describe("handed over by a game", function()
		local file = { Name = "turn 5" }

		before_each(function()
			env.SentientSystems_SetPendingLoad(file)
		end)

		it("loads when the main menu shows, and launches", function()
			env.LuaEvents.UpdateFiraxisLiveState()
			Configure(true)

			assert.same({ { "SetToDefaults", "internet" }, { "LoadGame", file, "steam" }, { "LaunchGame" } }, calls)
		end)

		it("loads only once, and puts the menu's setup back when the load is refused", function()
			refused = true
			env.LuaEvents.UpdateFiraxisLiveState()
			env.LuaEvents.UpdateFiraxisLiveState()

			assert.same({ { "SetToDefaults", "internet" }, { "LoadGame", file, "steam" }, { "LeaveGame" }, { "SetToDefaults" } }, calls)
		end)
	end)

	it("changes nothing when the main menu shows with no save handed over", function()
		env.LuaEvents.UpdateFiraxisLiveState()

		assert.same({}, calls)
	end)

	it("stops listening", function()
		env.SentientSystems_StopListeningForStarts()

		assert.same({}, handlers)
	end)
end)
