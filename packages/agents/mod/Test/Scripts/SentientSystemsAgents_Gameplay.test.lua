local Game = require("Game")

local env
local switches

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	switches = {}
	env.ExposedMembers = { SentientSystems = {} }
	env.PlayerManager = {
		SetLocalPlayerAndObserver = function(...)
			switches[#switches + 1] = { ... }
		end,
	}
end)

describe("SentientSystemsAgents_Gameplay", function()
	it("shares a function that moves the local seat", function()
		Game.run(env, "Scripts/SentientSystemsAgents_Gameplay.lua")

		assert.same({}, switches)

		env.ExposedMembers.SentientSystemsAgents.setLocalPlayer(2)

		assert.same({ { 2 } }, switches)
	end)

	it("replaces the table of an earlier game, and leaves core's alone", function()
		local core = env.ExposedMembers.SentientSystems

		env.ExposedMembers.SentientSystemsAgents = { old = true }

		Game.run(env, "Scripts/SentientSystemsAgents_Gameplay.lua")

		assert.is_nil(env.ExposedMembers.SentientSystemsAgents.old)
		assert.equal(core, env.ExposedMembers.SentientSystems)
	end)
end)
