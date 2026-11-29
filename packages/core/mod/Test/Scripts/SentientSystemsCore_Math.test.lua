local Game = require("Game")

local env

before_each(function()
	env = Game.new()
	Game.run(env, "Scripts/SentientSystemsCore_Math.lua")
end)

describe("SentientSystems_Round", function()
	it("rounds to a whole number when places is left out", function()
		assert.equal(3, env.SentientSystems_Round(2.5))
		assert.equal(2, env.SentientSystems_Round(2.49))
	end)

	it("rounds to the decimal places given", function()
		assert.equal(1.3, env.SentientSystems_Round(1.25, 1))
		assert.equal(0.667, env.SentientSystems_Round(2 / 3, 3))
	end)

	it("rounds a half up, toward positive infinity", function()
		assert.equal(-2, env.SentientSystems_Round(-2.5))
	end)
end)

describe("SentientSystems_RoundDown", function()
	it("rounds down to the decimal places given", function()
		assert.equal(37.2, env.SentientSystems_RoundDown(37.29, 1))
		assert.equal(12, env.SentientSystems_RoundDown(12.999, 0))
	end)

	it("keeps a number that has no more places", function()
		assert.equal(37.3, env.SentientSystems_RoundDown(37.3, 1))
		assert.equal(-4.3, env.SentientSystems_RoundDown(10 - 14.3, 1))
	end)

	it("rounds a negative number down, away from 0", function()
		assert.equal(-1.1, env.SentientSystems_RoundDown(-1.04, 1))
	end)
end)
