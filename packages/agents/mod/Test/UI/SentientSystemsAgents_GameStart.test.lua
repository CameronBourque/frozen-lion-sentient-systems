local Game = require("Game")

local env
local calls
local inSession
local refused
local seats
local version
local gameCore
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
	refused = {}
	seats = { [0] = "SENTIENT_SYSTEMS_HUMAN", "SENTIENT_SYSTEMS_AGENT" }
	version = "1.0.12.74 (1331792)"
	gameCore = "Expansion2"
	handlers = {}
	cache = {}
	env = Game.new()
	env.GameModeTypes = { INTERNET = "internet", SINGLEPLAYER = "single" }
	env.UI = {
		GetAppVersion = function()
			return version
		end,
	}
	env.DB = {
		ConfigurationQuery = function(_, ruleset)
			assert.equal("the ruleset", ruleset)

			return gameCore and { { GameCore = gameCore } }
		end,
	}
	env.PlayerConfigurations = setmetatable({}, {
		__index = function(_, playerID)
			return {
				GetValue = function(_, mark)
					return seats[playerID] == mark
				end,
			}
		end,
	})
	env.GameConfiguration = {
		GetValue = function(name)
			return name == "RULESET" and "the ruleset"
		end,
		GetParticipatingPlayerIDs = function()
			return { 0, 1, 2 }
		end,
		SetGameMode = function(mode)
			calls[#calls + 1] = { "SetGameMode", mode }
		end,
		SetToDefaults = function(mode)
			calls[#calls + 1] = { "SetToDefaults", mode }
		end,
	}
	env.ServerType = { SERVER_TYPE_STEAM = "steam", SERVER_TYPE_NONE = "none" }
	env.Network = {
		IsInSession = function()
			return inSession
		end,
		HostGame = function(serverType)
			calls[#calls + 1] = { "HostGame", serverType }
			inSession = not refused[serverType]
		end,
		LoadGame = function(file, serverType)
			calls[#calls + 1] = { "LoadGame", file, serverType }
			inSession = not refused[serverType]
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
		MultiplayerPopup = function(text, title)
			calls[#calls + 1] = { "MultiplayerPopup", text, title }
		end,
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

	it("starts a new local game when the host is refused", function()
		refused = { steam = true }
		env.LuaEvents.SentientSystemsAgents_HostGame()

		assert.same({ { "HostGame", "steam" }, { "LeaveGame" }, { "SetGameMode", "single" }, { "HostGame", "none" } }, calls)
	end)

	it("loads a save as a local game when the host is refused", function()
		local file = { Name = "turn 5" }

		refused = { steam = true }
		env.LuaEvents.SentientSystemsAgents_LoadGame(file)

		assert.same({ { "LoadGame", file, "steam" }, { "LeaveGame" }, { "SetGameMode", "single" }, { "LoadGame", file, "none" } }, calls)
	end)

	describe("that can't run as a local game", function()
		local function StartRefused()
			refused = { steam = true }
			env.LuaEvents.SentientSystemsAgents_HostGame()
		end

		local function AssertMessage(text)
			assert.equal(3, #calls)
			assert.equal("MultiplayerPopup", calls[3][1])
			assert.truthy(calls[3][2]:find(text, 1, true))
			assert.equal("LOC_GAME_START_ERROR_TITLE", calls[3][3])
		end

		it("says to update the mod when the game's version is new, and keeps the setup", function()
			version = "1.0.13.1 (1400000)"
			StartRefused()

			AssertMessage("doesn't know Civ VI 1.0.13.1 (1400000) yet. Update the mod")
		end)

		for _, core in ipairs({ "Base", "Expansion1", false }) do
			it("asks for Gathering Storm with the rules of " .. tostring(core), function()
				gameCore = core
				StartRefused()

				AssertMessage("Gathering Storm")
			end)
		end

		it("says so for a second person too", function()
			version = "another"
			seats[1] = "SENTIENT_SYSTEMS_HUMAN"
			StartRefused()

			AssertMessage("Update the mod")
		end)

		it("starts anyway with only you and the native AI", function()
			version = "another"
			gameCore = "Base"
			seats[1] = nil
			StartRefused()

			assert.same({ "HostGame", "none" }, calls[#calls])
		end)

		it("still starts as a hosted game", function()
			version = "another"
			gameCore = "Base"
			env.LuaEvents.SentientSystemsAgents_HostGame()

			assert.same({ { "HostGame", "steam" } }, calls)
		end)

		it("still loads a save, whose seats only the game can read", function()
			version = "another"
			refused = { steam = true }
			env.LuaEvents.SentientSystemsAgents_LoadGame({})

			assert.same({ "LoadGame", {}, "none" }, calls[#calls])
		end)
	end)

	it("doesn't launch a local game, which launches by itself", function()
		refused = { steam = true }
		env.LuaEvents.SentientSystemsAgents_HostGame()
		Configure(true)

		assert.equal(0, CountLaunches())
	end)

	it("makes the game forget a save that it refused twice, and puts the lobby's game mode back", function()
		refused = { steam = true, none = true }
		env.LuaEvents.SentientSystemsAgents_LoadGame({})

		assert.same({ { "LeaveGame" }, { "SetGameMode", "internet" } }, { calls[5], calls[6] })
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
			refused = { steam = true, none = true }
			env.LuaEvents["SentientSystemsAgents_" .. start]({})
			inSession = true
			Configure(true)
			assert.equal(0, CountLaunches())

			refused = {}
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
			refused = { steam = true, none = true }
			env.LuaEvents.UpdateFiraxisLiveState()
			env.LuaEvents.UpdateFiraxisLiveState()

			assert.same({ "SetToDefaults" }, calls[#calls])
			assert.equal(8, #calls)
		end)

		it("keeps the setup of a local game", function()
			refused = { steam = true }
			env.LuaEvents.UpdateFiraxisLiveState()

			assert.same({ "LoadGame", file, "none" }, calls[#calls])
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
