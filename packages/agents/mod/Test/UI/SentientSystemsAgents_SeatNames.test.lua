local Game = require("Game")

local env
local names
local broadcasts

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	names = {}
	broadcasts = {}
	env.Locale = {
		Lookup = function(key)
			return "text of " .. key
		end,
	}
	env.PlayerConfigurations = {}
	env.Network = {
		-- What the gameplay side reads from then on.
		BroadcastPlayerInfo = function(id)
			broadcasts[#broadcasts + 1] = { id, names[id] }
		end,
	}

	for id = 1, 2 do
		env.PlayerConfigurations[id] = {
			GetNickName = function()
				return names[id]
			end,
			GetLeaderName = function()
				return "LOC_LEADER_" .. id
			end,
			SetValue = function(_, key, name)
				assert.equal("NICK_NAME", key)
				names[id] = name
			end,
		}
	end

	Game.run(env, "UI/SentientSystemsAgents_SeatNames.lua")
end)

describe("SentientSystems_NameAgents", function()
	it("names each agent after its leader, then sends the name to the gameplay side", function()
		names[2] = ""

		env.SentientSystems_NameAgents({ 1, 2 })

		assert.same({ "text of LOC_LEADER_1", "text of LOC_LEADER_2" }, names)
		assert.same({ { 1, "text of LOC_LEADER_1" }, { 2, "text of LOC_LEADER_2" } }, broadcasts)
	end)

	it("keeps a name that a seat already has", function()
		names[1] = "Ada"

		env.SentientSystems_NameAgents({ 1 })

		assert.equal("Ada", names[1])
		assert.same({}, broadcasts)
	end)
end)
