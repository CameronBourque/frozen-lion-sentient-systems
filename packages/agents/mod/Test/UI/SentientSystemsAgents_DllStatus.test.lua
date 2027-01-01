local Game = require("Game")

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

describe("SentientSystems_CanDenounceAnyone", function()
	it("is true only when the game answers true to an action that doesn't exist", function()
		local env = Game.new()
		local answer, sent

		env.DiplomacyManager = {
			SendAction = function(...)
				sent = { ... }

				return answer
			end,
		}
		Game.run(env, "UI/SentientSystemsAgents_DllStatus.lua")

		assert.is_false(env.SentientSystems_CanDenounceAnyone())

		answer = false
		assert.is_false(env.SentientSystems_CanDenounceAnyone())

		answer = true
		assert.is_true(env.SentientSystems_CanDenounceAnyone())
		-- The action type that diplomacy.h in the DLL answers.
		assert.same({ -1, -1, 7331, {} }, sent)
	end)
end)
