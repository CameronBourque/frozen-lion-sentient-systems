local Game = require("Game")

local env
local camera
local looks

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	camera = { 120.5, -44 }
	looks = {}
	env.UI = {
		GetMapLookAtWorldTarget = function()
			return camera[1], camera[2]
		end,
		LookAtPosition = function(...)
			looks[#looks + 1] = { ... }
		end,
	}
	Game.run(env, "UI/SentientSystemsAgents_Camera.lua")
end)

describe("the camera", function()
	it("goes back at once to where it was held", function()
		env.SentientSystems_HoldCamera()
		camera = { 0, 0 }
		env.SentientSystems_ReturnCamera()

		assert.same({ { 120.5, -44, true } }, looks)
	end)

	it("goes back once for each hold", function()
		env.SentientSystems_HoldCamera()
		env.SentientSystems_ReturnCamera()
		env.SentientSystems_ReturnCamera()

		assert.equal(1, #looks)
	end)

	it("stays alone with no hold", function()
		env.SentientSystems_ReturnCamera()

		assert.same({}, looks)
	end)
end)
