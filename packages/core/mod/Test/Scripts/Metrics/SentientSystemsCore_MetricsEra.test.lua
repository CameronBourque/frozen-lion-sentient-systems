local FakeGame = require("FakeGame")
local Game = require("Game")

-- Returns the era JSON of player 0, whose era is given, in a game in the era
-- with the rest of world, or nil when it is left out.
local function EraOf(era, world)
	local env = Game.new()
	local setup = { era = era, players = { [0] = { era = { score = 200, age = "golden", dark = 228, golden = 239 } }, [1] = {} } }

	for key, value in pairs(world or {}) do
		setup[key] = value
	end

	FakeGame.Install(env, setup)
	Game.run(env, "Scripts/Metrics/SentientSystemsCore_Metrics.lua")

	return env.SentientSystems_GetMetrics():match("\"era\":(%b{})")
end

describe("SentientSystems_GetEraMetrics", function()
	it("gives the era, the era score, the age, and the scores the next ages need", function()
		assert.equal(
			"{\"age\":\"golden\",\"score\":200,\"thresholds\":{\"golden\":239,\"normal\":228},\"type\":\"ERA_RENAISSANCE\"}",
			EraOf({ type = "ERA_RENAISSANCE" })
		)
	end)

	it("gives a player with no score of their own a normal age and a score of 0", function()
		local env = Game.new()

		FakeGame.Install(env, { era = { type = "ERA_RENAISSANCE" }, players = { [0] = {}, [1] = {} } })
		Game.run(env, "Scripts/Metrics/SentientSystemsCore_Metrics.lua")

		local _, second = env.SentientSystems_GetMetrics():match("\"era\":(%b{}).-\"era\":(%b{})")

		assert.equal("{\"age\":\"normal\",\"score\":0,\"thresholds\":{\"golden\":0,\"normal\":0},\"type\":\"ERA_RENAISSANCE\"}", second)
	end)

	it("leaves out the thresholds in the final era", function()
		assert.equal("{\"age\":\"golden\",\"score\":200,\"type\":\"ERA_INFORMATION\"}", EraOf({ type = "ERA_INFORMATION", final = true }))
	end)

	it("leaves out the normal threshold in the Dramatic Ages mode", function()
		assert.truthy(EraOf({ type = "ERA_RENAISSANCE" }, { dramaticAges = true }):find("\"thresholds\":{\"golden\":239}", 1, true))
	end)

	it("leaves out the era without Rise and Fall", function()
		assert.is_nil(EraOf(nil))
	end)
end)
