local FakeGame = require("FakeGame")
local Game = require("Game")

local env

-- Player 0 sees (5, 5), and has only revealed (6, 5).
local function Load(rival)
	env = Game.new()

	FakeGame.Install(env, {
		players = {
			[0] = { visible = { { 5, 5 } }, revealed = { { 6, 5 } } },
			[1] = { units = { rival } },
		},
	})
	Game.run(env, "Scripts/State/SentientSystemsCore_State.lua")
end

local function SeesUnit(rival)
	Load(rival)

	return env.SentientSystems_IsUnitVisible(0, env.Players[1]:GetUnits():FindID(rival.id))
end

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

describe("SentientSystems_IsUnitVisible", function()
	it("shows a unit on a visible tile", function()
		assert.is_true(SeesUnit({ id = 1, type = "UNIT_WARRIOR", x = 5, y = 5 }))
	end)

	it("hides a unit on a fogged tile", function()
		assert.is_false(SeesUnit({ id = 1, type = "UNIT_WARRIOR", x = 6, y = 5 }))
	end)

	it("shows a stealthy unit only when the UI state does", function()
		assert.is_false(SeesUnit({ id = 1, type = "UNIT_SUBMARINE", x = 5, y = 5, hidden = true }))
		assert.is_true(SeesUnit({ id = 1, type = "UNIT_SUBMARINE", x = 5, y = 5, hidden = false }))
	end)

	it("hides another player's spy, which has no hidden visibility of its own", function()
		assert.is_false(SeesUnit({ id = 1, type = "UNIT_SPY", x = 5, y = 5, hidden = true }))
	end)
end)
