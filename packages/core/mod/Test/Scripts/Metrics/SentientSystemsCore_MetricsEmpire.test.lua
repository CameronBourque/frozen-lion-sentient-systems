local FakeGame = require("FakeGame")
local Game = require("Game")

-- Returns the empire JSON of player 0 in a world.
local function EmpireOf(world)
	local env = Game.new()

	FakeGame.Install(env, world)
	Game.run(env, "Scripts/Metrics/SentientSystemsCore_Metrics.lua")

	return env.SentientSystems_GetMetrics():match("\"empire\":(%b{})")
end

describe("SentientSystems_GetEmpireMetrics", function()
	it("gives the military strength, the cities, their population, and the techs and civics researched", function()
		local empire = EmpireOf({
			players = {
				[0] = {
					military = 412.6,
					cities = { { id = 65536, population = 7 }, { id = 131072, population = 3 } },
					techs = { options = {
						{ type = "TECH_POTTERY", researched = true },
						{ type = "TECH_MINING", researched = true },
						{ type = "TECH_WRITING" },
					} },
					civics = { options = {
						{ type = "CIVIC_CODE_OF_LAWS", researched = true },
						{ type = "CIVIC_CRAFTSMANSHIP" },
					} },
				},
			},
		})

		assert.equal("{\"cities\":2,\"civics\":1,\"military\":413,\"population\":10,\"techs\":2}", empire)
	end)

	it("counts only the player's own research", function()
		local empire = EmpireOf({
			players = {
				[0] = { techs = { options = { { type = "TECH_POTTERY" } } } },
				[1] = { techs = { options = { { type = "TECH_MINING", researched = true } } } },
			},
		})

		assert.truthy(empire:find("\"techs\":0", 1, true))
	end)
end)
