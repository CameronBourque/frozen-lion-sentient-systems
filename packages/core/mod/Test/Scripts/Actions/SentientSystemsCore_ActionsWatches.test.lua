local FakeGame = require("FakeGame")
local Game = require("Game")
local Helpers = require("Helpers")

local With = Helpers.With

local SCOUT = { id = 196608, type = "UNIT_SCOUT", x = 10, y = 10, moves = 3, paths = { { x = 11, y = 10 } } }
local ROME = { id = 65536, name = "LOC_CITY_NAME_ROME", x = 10, y = 10, population = 1 }

-- Returns an environment with the state and the actions loaded into a fake
-- game where player 0 has the units and the cities.
local function Load(units, cities)
	local env = Game.new()

	FakeGame.Install(env, { players = { [0] = { units = units, cities = cities or {} } } })
	Game.run(env, "Scripts/State/SentientSystemsCore_State.lua")
	Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

	return env
end

-- Returns the changed records the bridge would read, as JSON.
local function Changed(env, units, cities, shown)
	return env.SentientSystems_EncodeJson({ units = units, cities = cities, blockers = env.SentientSystems_GetBlockerState(0), shown = shown })
end

describe("SentientSystems_RunAction", function()
	it("opens the watch an action returns and gives its token and event in its place", function()
		local env = Load({ SCOUT })
		local watch = env.SentientSystems_WatchUnit(0, SCOUT.id, "UnitMoveComplete")

		assert.equal("{\"ok\":true,\"watch\":{\"event\":\"UnitMoveComplete\",\"token\":1}}", env.SentientSystems_RunAction("MoveUnit", function()
			return nil, { watch = watch }
		end))
		assert.equal("{\"ok\":true,\"watch\":{\"token\":2}}", env.SentientSystems_RunAction("UnitAction", function()
			return nil, { watch = env.SentientSystems_WatchUnit(0, SCOUT.id) }
		end))
	end)

	it("opens no watch for an action that failed", function()
		local env = Load({ SCOUT })

		env.SentientSystems_RunAction("MoveUnit", function()
			return "No moves left."
		end)

		assert.same({}, env.SentientSystems_OpenWatches)
	end)
end)

describe("the unit actions' watches", function()
	it("a move waits for the unit's move to complete", function()
		local env = Load({ SCOUT })

		assert.equal("{\"ok\":true,\"watch\":{\"event\":\"UnitMoveComplete\",\"token\":1}}", env.SentientSystems_MoveUnit(0, SCOUT.id, 11, 10))
	end)

	it("an order with no confirmed event waits a fixed time", function()
		local env = Load({ With(SCOUT, { canEver = { "skip" }, canNow = { "skip" } }) })

		assert.equal("{\"ok\":true,\"watch\":{\"token\":1}}", env.SentientSystems_UnitAction(0, SCOUT.id, "skip"))
	end)

	it("a stance waits for the unit's activity to change", function()
		local env = Load({ With(SCOUT, { canEver = { "sleep" }, canNow = { "sleep" } }) })

		assert.equal("{\"ok\":true,\"watch\":{\"event\":\"UnitActivityChanged\",\"token\":1}}", env.SentientSystems_UnitAction(0, SCOUT.id, "sleep"))
	end)

	it("found_city waits for the settler to leave the map and names its tile for the new city", function()
		local env = Load({ With(SCOUT, { type = "UNIT_SETTLER", canNow = { "found_city" } }) })

		assert.equal("{\"ok\":true,\"watch\":{\"event\":\"UnitRemovedFromMap\",\"token\":1}}", env.SentientSystems_UnitAction(0, SCOUT.id, "found_city"))
		assert.same({ x = 10, y = 10 }, env.SentientSystems_OpenWatches[1].cityAt)
	end)
end)

describe("the watch handlers", function()
	it("print the token once when the event names the watched player and unit", function()
		local env = Load({ SCOUT })

		env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id, "UnitMoveComplete"))
		Helpers.Fire(env.Events, "UnitMoveComplete", 0, SCOUT.id, 11, 10)
		Helpers.Fire(env.Events, "UnitMoveComplete", 0, SCOUT.id, 11, 10)

		assert.same({ "[SENTIENTSYSTEMS] ACTION_DONE 1" }, env.printed)
	end)

	it("are added once per event, when a watch first waits for it", function()
		local env = Load({ SCOUT })

		assert.same({}, env.Events.UnitMoveComplete.handlers)
		env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id, "UnitMoveComplete"))
		env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id, "UnitMoveComplete"))
		env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id))

		assert.equal(1, #env.Events.UnitMoveComplete.handlers)
	end)

	it("ignore another event, player, or unit, and the game's events with no watch open", function()
		local env = Load({ SCOUT })

		Helpers.Fire(env.Events, "UnitMoveComplete", 0, SCOUT.id, 11, 10)
		env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id, "UnitMoveComplete"))
		Helpers.Fire(env.Events, "UnitActivityChanged", 0, SCOUT.id, 1)
		Helpers.Fire(env.Events, "UnitMoveComplete", 1, SCOUT.id, 11, 10)
		Helpers.Fire(env.Events, "UnitMoveComplete", 0, 7, 11, 10)

		assert.same({}, env.printed)
	end)
end)

describe("SentientSystems_GetChanged", function()
	it("returns the unit's row, marked shown once its event fired, and closes the watch", function()
		local env = Load({ SCOUT })
		local token = env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id, "UnitMoveComplete")).token
		local row = env.SentientSystems_GetUnitState(env.UnitManager.GetUnit(0, SCOUT.id))

		Helpers.Fire(env.Events, "UnitMoveComplete", 0, SCOUT.id, 10, 10)

		assert.equal(Changed(env, { row }, {}, true), env.SentientSystems_GetChanged(token))
		assert.same({}, env.SentientSystems_OpenWatches)
	end)

	it("says shown is false when the event hasn't fired, and true for a watch with no event", function()
		local env = Load({ SCOUT })
		local late = env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id, "UnitMoveComplete")).token
		local timed = env.SentientSystems_OpenWatch(env.SentientSystems_WatchUnit(0, SCOUT.id)).token

		assert.truthy(env.SentientSystems_GetChanged(late):find("\"shown\":false", 1, true))
		assert.truthy(env.SentientSystems_GetChanged(timed):find("\"shown\":true", 1, true))
	end)

	it("marks a unit that left the map as gone, and returns the player's city on the watched tile", function()
		local env = Load({}, { ROME })
		local watch = env.SentientSystems_WatchUnit(0, SCOUT.id)

		watch.cityAt = { x = ROME.x, y = ROME.y }

		local token = env.SentientSystems_OpenWatch(watch).token
		local city = env.SentientSystems_GetCityState(env.Players[0], env.Cities.GetCityInPlot(ROME.x, ROME.y))

		assert.equal(Changed(env, { { id = SCOUT.id, gone = true } }, { city }, true), env.SentientSystems_GetChanged(token))
	end)

	it("returns a city watch's city, and the units a purchase added before its event", function()
		local env = Load({}, { ROME })
		local token = env.SentientSystems_OpenWatch(env.SentientSystems_WatchCity(0, ROME.id, "CityMadePurchase", true)).token

		Helpers.Fire(env.Events, "UnitAddedToMap", 1, 40, 10, 10)
		Helpers.Fire(env.Events, "UnitAddedToMap", 0, SCOUT.id, 10, 10)
		Helpers.Fire(env.Events, "CityMadePurchase", 0, ROME.id, 10, 10)
		Helpers.Fire(env.Events, "UnitAddedToMap", 0, 41, 10, 10)

		local city = env.SentientSystems_GetCityState(env.Players[0], env.Players[0]:GetCities():FindID(ROME.id))

		assert.same({ "[SENTIENTSYSTEMS] ACTION_DONE 1" }, env.printed)
		assert.equal(Changed(env, { { id = SCOUT.id, gone = true } }, { city }, true), env.SentientSystems_GetChanged(token))
	end)

	it("ends a player watch on an event that names only the player", function()
		local env = Load({ SCOUT })

		env.SentientSystems_OpenWatch(env.SentientSystems_WatchPlayer(0, "ResearchQueueChanged"))
		Helpers.Fire(env.Events, "ResearchQueueChanged", 1)
		Helpers.Fire(env.Events, "ResearchQueueChanged", 0)

		assert.same({ "[SENTIENTSYSTEMS] ACTION_DONE 1" }, env.printed)
	end)

	it("adds no unit to a watch that doesn't take new units", function()
		local env = Load({ SCOUT }, { ROME })
		local token = env.SentientSystems_OpenWatch(env.SentientSystems_WatchCity(0, ROME.id, "CityProductionQueueChanged")).token

		assert.same({}, env.Events.UnitAddedToMap.handlers)
		assert.truthy(env.SentientSystems_GetChanged(token):find("\"units\":[]", 1, true))
	end)

	it("returns no city when none stands on the watched tile", function()
		local env = Load({ SCOUT })
		local watch = env.SentientSystems_WatchUnit(0, SCOUT.id)

		watch.cityAt = { x = 30, y = 30 }

		assert.truthy(env.SentientSystems_GetChanged(env.SentientSystems_OpenWatch(watch).token):find("\"cities\":[]", 1, true))
	end)

	it("raises an error for a token with no open watch", function()
		local env = Load({ SCOUT })

		assert.has_error(function()
			env.SentientSystems_GetChanged(5)
		end, "no open watch 5")
	end)
end)
