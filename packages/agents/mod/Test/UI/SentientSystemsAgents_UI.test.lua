local Game = require("Game")

local MOD_ID = "A650D0FD-3418-4B54-8FC1-9B1DD42ECC89"

local env

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	env.Modding = {
		GetActiveMods = function()
			return {
				{ Id = "4873eb62-8ccc-4574-b784-dda455e74e68", Handle = 1 },
				{ Id = MOD_ID:lower(), Handle = 2 },
			}
		end,
		GetModProperty = function(handle, name)
			return handle == 2 and name == "Version" and "0.4.0" or nil
		end,
	}
end)

describe("SentientSystemsAgents_UI", function()
	it("prints its version once when it loads", function()
		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		assert.same({ "SentientSystemsAgents_UI loaded, version 0.4.0" }, env.printed)
	end)

	it("reports an error to the bridge and still loads", function()
		env.Modding.GetActiveMods = function()
			error("no mods", 0)
		end

		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		assert.same({ "[SENTIENTSYSTEMS] ERROR PrintAgentsVersion no mods" }, env.printed)
	end)
end)
