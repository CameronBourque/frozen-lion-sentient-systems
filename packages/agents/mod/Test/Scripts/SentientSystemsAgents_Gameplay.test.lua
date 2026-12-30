local Game = require("Game")

local env
local calls

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	calls = {}
	env.ExposedMembers = { SentientSystems = {} }
	env.PlayerManager = {
		SetLocalPlayerAndObserver = function(...)
			calls[#calls + 1] = { "seat", ... }
		end,
		SetLocalObserverTo = function(...)
			calls[#calls + 1] = { "observer", ... }
		end,
	}
end)

describe("SentientSystemsAgents_Gameplay", function()
	it("moves the local seat, then gives the view back to the viewer", function()
		Game.run(env, "Scripts/SentientSystemsAgents_Gameplay.lua")

		assert.same({}, calls)

		env.ExposedMembers.SentientSystemsAgents.moveSeat(2, 0)

		assert.same({ { "seat", 2 }, { "observer", 0 } }, calls)
	end)

	it("shares the viewer, and none before the first switch", function()
		Game.run(env, "Scripts/SentientSystemsAgents_Gameplay.lua")

		local shared = env.ExposedMembers.SentientSystemsAgents

		assert.is_nil(shared.viewerID)

		shared.moveSeat(2, 0)

		assert.equal(0, shared.viewerID)
	end)

	it("replaces the table of an earlier game, and leaves core's alone", function()
		local core = env.ExposedMembers.SentientSystems

		env.ExposedMembers.SentientSystemsAgents = { old = true }

		Game.run(env, "Scripts/SentientSystemsAgents_Gameplay.lua")

		assert.is_nil(env.ExposedMembers.SentientSystemsAgents.old)
		assert.equal(core, env.ExposedMembers.SentientSystems)
	end)
end)
