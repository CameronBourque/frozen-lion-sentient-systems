local Game = require("Game")

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

-- The action types that diplomacy.h in the DLL answers.
for name, actionType in pairs({ SentientSystems_CanDenounceAnyone = 7331, SentientSystems_AddLocalGameHooks = 7332 }) do
	describe(name, function()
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

			assert.is_false(env[name]())

			answer = false
			assert.is_false(env[name]())

			answer = true
			assert.is_true(env[name]())
			assert.same({ -1, -1, actionType, {} }, sent)
		end)
	end)
end
