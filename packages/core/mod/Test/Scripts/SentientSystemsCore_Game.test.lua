local FakeGame = require("FakeGame")
local Game = require("Game")

-- Returns the game JSON of a world.
local function GameOf(world)
	local env = Game.new()

	FakeGame.Install(env, world)
	Game.run(env, "Scripts/SentientSystemsCore_Game.lua")

	return env.SentientSystems_GetGame()
end

describe("SentientSystems_GetGame", function()
	it("gives the turn and the local player", function()
		assert.equal("{\"localPlayer\":2,\"turn\":40}", GameOf({ turn = 40, localPlayer = 2 }))
	end)
end)
