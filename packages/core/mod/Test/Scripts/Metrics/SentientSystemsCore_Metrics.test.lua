local FakeGame = require("FakeGame")
local Game = require("Game")

-- Returns the metrics JSON of a world.
local function MetricsOf(world)
	local env = Game.new()

	FakeGame.Install(env, world)
	Game.run(env, "Scripts/Metrics/SentientSystemsCore_Metrics.lua")

	return env.SentientSystems_GetMetrics()
end

-- The yields JSON of a player with no yields.
local NO_YIELDS = ",\"yields\":{\"culture\":0,\"faith\":0,\"food\":0,"
	.. "\"gold\":{\"balance\":0,\"gross\":0,\"net\":0},\"production\":0,\"science\":0}"

-- Returns the categories JSON of a player with the points in civics and empire,
-- and 0 in the rest.
local function Categories(civics, empire)
	return "{\"CATEGORY_CIVICS\":" .. civics .. ",\"CATEGORY_EMPIRE\":" .. empire
		.. ",\"CATEGORY_ERA_SCORE\":0,\"CATEGORY_GREAT_PEOPLE\":0,\"CATEGORY_RELIGION\":0,"
		.. "\"CATEGORY_TECH\":0,\"CATEGORY_WONDER\":0}"
end

describe("SentientSystems_GetMetrics", function()
	it("gives every major player's score and categories, met or not, in ID order", function()
		local json = MetricsOf({
			players = {
				[0] = { score = 10, categories = { CATEGORY_CIVICS = 3, CATEGORY_EMPIRE = 7 }, met = {} },
				[1] = { score = 30, categories = { CATEGORY_EMPIRE = 30 }, met = {} },
			},
		})

		assert.equal(
			"{\"players\":[{\"categories\":" .. Categories(3, 7) .. ",\"player\":0,\"score\":10" .. NO_YIELDS .. "},"
				.. "{\"categories\":" .. Categories(0, 30) .. ",\"player\":1,\"score\":30" .. NO_YIELDS .. "}]}",
			json
		)
	end)

	it("leaves out city-states", function()
		local json = MetricsOf({ players = { [0] = { score = 5 }, [1] = { score = 5, minor = {} } } })

		assert.is_nil(json:find("\"player\":1", 1, true))
	end)
end)
