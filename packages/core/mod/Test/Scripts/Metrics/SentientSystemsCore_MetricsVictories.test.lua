local FakeGame = require("FakeGame")
local Game = require("Game")

local BUDDHISM = "RELIGION_BUDDHISM"

-- Returns the metrics JSON of the victory of player 0 in a world, or nil when
-- the victory is left out.
local function VictoryOf(key, world)
	local env = Game.new()

	FakeGame.Install(env, world)
	Game.run(env, "Scripts/Metrics/SentientSystemsCore_Metrics.lua")

	local victories = env.SentientSystems_GetMetrics():match("\"victories\":(%b{})")

	return victories and victories:match("\"" .. key .. "\":(%b{})")
end

local function City(id, data)
	data.id, data.name, data.x, data.y, data.population = id, "LOC_X", id, 1, 1

	return data
end

describe("SentientSystems_GetVictoryMetrics", function()
	it("counts the science stages done out of all of them, and the light years with Gathering Storm", function()
		local json = VictoryOf("science", {
			expansion2 = true,
			lightYearsNeeded = 50,
			players = {
				[0] = {
					cities = { City(65536, { capital = true }) },
					projectsAdvanced = { "PROJECT_LAUNCH_EARTH_SATELLITE" },
					lightYears = 12.34,
					progress = { VICTORY_TECHNOLOGY = 0.10000000149 },
				},
			},
		})

		assert.equal("{\"lightYears\":{\"current\":12.3,\"needed\":50},\"progress\":0.1,\"stages\":{\"done\":1,\"needed\":4}}", json)
	end)

	it("has three science stages and no light years in the base game", function()
		local json = VictoryOf("science", { players = { [0] = { cities = { City(65536, { capital = true }) } } } })

		assert.equal("{\"progress\":0,\"stages\":{\"done\":0,\"needed\":3}}", json)
	end)

	it("gives the visiting tourists, the number needed, and the domestic tourists", function()
		local json = VictoryOf("culture", {
			players = {
				[0] = { visitingTourists = 40, domesticTourists = 12 },
				[1] = { domesticTourists = 55 },
				[2] = { domesticTourists = 30 },
			},
		})

		assert.equal("{\"progress\":0,\"tourists\":{\"domestic\":12,\"needed\":56,\"visiting\":40}}", json)
	end)

	it("counts the capitals captured out of all the others, and the rivals that still hold their own", function()
		local json = VictoryOf("domination", {
			players = {
				[0] = { cities = {
					City(65536, { capital = true }),
					City(65537, { capital = false, originalCapital = true, originalOwner = 1 }),
				} },
				[1] = { cities = { City(131072, { capital = true, originalCapital = false }) } },
				[2] = { cities = { City(196608, { capital = true }) } },
				[3] = {},
				[4] = { minor = {}, cities = { City(262144, { capital = true, originalCapital = true, originalOwner = 3 }) } },
			},
		})

		assert.equal(
			"{\"capitals\":{\"captured\":1,\"needed\":3},\"hasOriginalCapital\":true,\"progress\":0,\"rivalsHoldingCapital\":1}",
			json
		)
	end)

	it("says when a player has lost their own original capital", function()
		local json = VictoryOf("domination", {
			players = {
				[0] = {},
				[1] = { cities = { City(131072, { capital = true }), City(131073, { capital = false, originalCapital = true, originalOwner = 0 }) } },
			},
		})

		assert.equal(
			"{\"capitals\":{\"captured\":0,\"needed\":1},\"hasOriginalCapital\":false,\"progress\":0,\"rivalsHoldingCapital\":1}",
			json
		)
	end)

	it("counts the civs converted out of the living major players, and none without a religion", function()
		local players = {
			[0] = { religion = { type = BUDDHISM, name = "Buddhism" }, majorityReligion = BUDDHISM },
			[1] = { majorityReligion = BUDDHISM },
			[2] = {},
			[3] = { minor = {}, majorityReligion = BUDDHISM },
		}

		assert.equal("{\"civs\":{\"converted\":2,\"needed\":3},\"progress\":0}", VictoryOf("religion", { players = players }))

		players[0].religion = nil
		assert.equal("{\"civs\":{\"converted\":0,\"needed\":3},\"progress\":0}", VictoryOf("religion", { players = players }))
	end)

	it("gives the diplomatic points out of the points needed with Gathering Storm only", function()
		local players = { [0] = { points = 7, progress = { VICTORY_DIPLOMATIC = 0.35 } } }

		assert.equal("{\"points\":{\"current\":7,\"needed\":20},\"progress\":0.35}", VictoryOf("diplomatic", { expansion2 = true, players = players }))
		assert.is_nil(VictoryOf("diplomatic", { players = players }))
	end)

	it("leaves out a victory that is off or that the player can't win, and the whole field when none is left", function()
		local players = { [0] = {} }

		assert.is_nil(VictoryOf("culture", { disabledVictories = { VICTORY_CULTURE = true }, players = players }))
		assert.is_nil(VictoryOf("religion", { unwinnable = { VICTORY_RELIGIOUS = true }, players = players }))
		assert.truthy(VictoryOf("science", { unwinnable = { VICTORY_RELIGIOUS = true }, players = players }))

		local env = Game.new()

		FakeGame.Install(env, {
			unwinnable = { VICTORY_TECHNOLOGY = true, VICTORY_CULTURE = true, VICTORY_CONQUEST = true, VICTORY_RELIGIOUS = true },
			players = players,
		})
		Game.run(env, "Scripts/Metrics/SentientSystemsCore_Metrics.lua")
		assert.is_nil(env.SentientSystems_GetMetrics():find("victories", 1, true))
	end)
end)
