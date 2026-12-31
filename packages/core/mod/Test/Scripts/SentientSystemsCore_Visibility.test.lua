local FakeGame = require("FakeGame")
local Game = require("Game")
local Helpers = require("Helpers")

local With = Helpers.With

local SEEKER = { id = 9, type = "UNIT_WARRIOR", x = 0, y = 0 }
local SUBMARINE = { id = 1, type = "UNIT_SUBMARINE", x = 5, y = 5, combat = 65, stealthy = true, foundBy = { 0 } }

local env

-- Player 0 sees (5, 5), and has only revealed (6, 5).
local function Load(rivals, own)
	own = own or { units = { SEEKER } }
	env = Game.new()

	FakeGame.Install(env, {
		players = {
			[0] = { visible = { { 5, 5 } }, revealed = { { 6, 5 } }, units = own.units, cities = own.cities },
			[1] = { units = rivals },
		},
	})
	Game.run(env, "Scripts/State/SentientSystemsCore_State.lua")
end

-- Whether player 0 sees the first of the units, all of player 1.
local function SeesUnit(rivals, own)
	Load(rivals, own)

	return env.SentientSystems_IsUnitVisible(0, env.Players[1]:GetUnits():FindID(rivals[1].id))
end

describe("SentientSystems_GetShownPlayer", function()
	it("gives the player itself and a met one by ID, an unmet one as unmet, and nothing for no player", function()
		env = Game.new()
		FakeGame.Install(env, { players = { [0] = { met = { 1 } }, [1] = {}, [2] = {} } })
		Game.run(env, "Scripts/State/SentientSystemsCore_State.lua")

		for otherID, shown in pairs({ [0] = { 0 }, [1] = { 1 }, [2] = { nil, true }, [-1] = {} }) do
			assert.same(shown, { env.SentientSystems_GetShownPlayer(0, otherID) })
		end
	end)
end)

describe("the tile checks", function()
	before_each(function()
		Load()
	end)

	it("tell a visible tile from a fogged and an unknown one", function()
		assert.is_true(env.SentientSystems_IsTileVisible(0, 5, 5))
		assert.is_false(env.SentientSystems_IsTileVisible(0, 6, 5))
		assert.is_true(env.SentientSystems_IsTileRevealed(0, 6, 5))
		assert.is_false(env.SentientSystems_IsTileRevealed(0, 7, 5))
	end)

	it("answer for the player they name", function()
		assert.is_false(env.SentientSystems_IsTileVisible(1, 5, 5))
		assert.is_false(env.SentientSystems_IsTileRevealed(1, 5, 5))
	end)

	it("read the shared table at each call", function()
		env.ExposedMembers.SentientSystems = {
			isRevealed = function()
				return "revealed"
			end,
			isVisible = function()
				return "visible"
			end,
		}

		assert.equal("visible", env.SentientSystems_IsTileVisible(0, 9))
		assert.equal("revealed", env.SentientSystems_IsTileRevealed(0, 9))
	end)

	it("raise an error when the gameplay script is missing", function()
		env.ExposedMembers.SentientSystems = {}

		assert.has_error(function()
			env.SentientSystems_IsTileVisible(0, 5, 5)
		end)
		assert.has_error(function()
			env.SentientSystems_IsTileRevealed(0, 5, 5)
		end)
	end)
end)

describe("the player checks", function()
	before_each(function()
		env = Game.new()

		FakeGame.Install(env, { players = { [0] = { met = { 1 } }, [1] = {}, [2] = {} } })
		Game.run(env, "Scripts/State/SentientSystemsCore_State.lua")
	end)

	it("tell a met player from an unmet one, for the player they name", function()
		assert.is_true(env.SentientSystems_HasMet(0, 1))
		assert.is_true(env.SentientSystems_IsKnownPlayer(0, 1))
		assert.is_false(env.SentientSystems_HasMet(0, 2))
		assert.is_false(env.SentientSystems_IsKnownPlayer(0, 2))
		assert.is_false(env.SentientSystems_HasMet(1, 0))
		assert.is_false(env.SentientSystems_IsKnownPlayer(1, 0))
	end)

	it("say a player knows itself, though it hasn't met itself", function()
		assert.is_false(env.SentientSystems_HasMet(0, 0))
		assert.is_true(env.SentientSystems_IsKnownPlayer(0, 0))
	end)
end)

describe("SentientSystems_IsUnitVisible", function()
	it("shows a unit on a visible tile, with nothing to find it", function()
		assert.is_true(SeesUnit({ With(SEEKER, { x = 5, y = 5 }) }, {}))
	end)

	it("hides a unit on a fogged tile, stealthy or not", function()
		assert.is_false(SeesUnit({ With(SEEKER, { x = 6, y = 5 }) }))
		assert.is_false(SeesUnit({ With(SUBMARINE, { x = 6 }) }))
	end)

	it("shows a stealthy unit only to a player who has found it", function()
		assert.is_true(SeesUnit({ SUBMARINE }))
		assert.is_false(SeesUnit({ With(SUBMARINE, { foundBy = {} }) }))
		assert.is_false(SeesUnit({ With(SUBMARINE, { foundBy = { 2 } }) }))
	end)

	it("doesn't take another unit on the tile for the stealthy one", function()
		local builder = { id = 2, type = "UNIT_BUILDER", x = 5, y = 5 }

		assert.is_true(SeesUnit({ SUBMARINE, builder }))
		assert.is_false(SeesUnit({ With(SUBMARINE, { foundBy = {} }), builder }))
	end)

	it("asks past a spy and a trader, and asks the cities of a player with nothing else", function()
		local spy = { id = 7, type = "UNIT_SPY", x = 0, y = 0 }

		assert.is_true(SeesUnit({ SUBMARINE }, { units = { spy, SEEKER } }))
		assert.is_true(SeesUnit({ SUBMARINE }, { units = { spy }, cities = { { id = 1, name = "LOC_CITY_NAME_ROME", x = 1, y = 1 } } }))
		assert.is_false(SeesUnit({ SUBMARINE }, { units = { spy } }))
	end)

	it("hides another player's spy", function()
		assert.is_false(SeesUnit({ { id = 1, type = "UNIT_SPY", x = 5, y = 5 } }))
	end)
end)
