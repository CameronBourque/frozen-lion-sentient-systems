local FakeGame = require("FakeGame")
local Game = require("Game")

-- Returns the yields JSON of player 0 in a world.
local function YieldsOf(world)
	local env = Game.new()

	FakeGame.Install(env, world)
	Game.run(env, "Scripts/Metrics/SentientSystemsCore_Metrics.lua")

	return env.SentientSystems_GetMetrics():match("\"yields\":(%b{})")
end

-- A player with each yield the top bar shows.
local PLAYER = {
	science = 12.34,
	culture = 8.06,
	faithPerTurn = 4.25,
	gold = 207.8,
	goldPerTurn = 21.46,
	upkeep = 9,
	cities = {
		{ id = 65536, yields = { FOOD = 6.5, PRODUCTION = 9.25 } },
		{ id = 131072, yields = { FOOD = 2, PRODUCTION = 3.1 } },
	},
}

describe("SentientSystems_GetYieldMetrics", function()
	it("gives the yields per turn rounded down, the gold before and after upkeep, and the sums of the cities' rounded yields", function()
		assert.equal(
			"{\"culture\":8,\"faith\":4.2,\"food\":8.5,\"gold\":{\"balance\":207,\"gross\":21.4,\"net\":12.4},"
				.. "\"production\":12.3,\"science\":12.3}",
			YieldsOf({ players = { [0] = PLAYER } })
		)
	end)

	it("gives favor with Gathering Storm", function()
		local yields = YieldsOf({ expansion2 = true, players = { [0] = { favor = 140, favorPerTurn = 3.04 } } })

		assert.truthy(yields:find("\"favor\":{\"balance\":140,\"perTurn\":3}", 1, true))
	end)

	it("leaves out favor without Gathering Storm", function()
		assert.is_nil(YieldsOf({ players = { [0] = { favor = 140 } } }):find("favor", 1, true))
	end)
end)
