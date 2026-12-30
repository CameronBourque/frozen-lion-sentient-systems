local Game = require("Game")

local PERSON, AGENT, OTHER_AGENT, AI = 0, 1, 2, 3

local env
local sent

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	sent = {}
	env.SentientSystems_GetMarkedSeats = function()
		return { AGENT, OTHER_AGENT }, { PERSON }
	end
	env.DB = {
		MakeHash = function(name)
			return "hash of " .. name
		end,
	}
	env.Locale = {
		Lookup = function(key, ...)
			return table.concat({ key, ... }, " ")
		end,
	}
	env.NotificationManager = {
		SendNotification = function(...)
			sent[#sent + 1] = { ... }
		end,
	}
	env.PlayerConfigurations = {
		[AGENT] = {
			GetNickName = function()
				return "Dido"
			end,
		},
	}
	Game.run(env, "UI/SentientSystemsAgents_Notices.lua")
end)

describe("SentientSystems_NoteDenouncement", function()
	it("tells a person which agent denounced them", function()
		env.SentientSystems_NoteDenouncement(AGENT, PERSON)

		assert.same({ {
			PERSON,
			"hash of NOTIFICATION_DIPLO_FRIENDSHIP_EXPIRED",
			{
				Message = "LOC_DIPLOMACY_DENOUNCE_NOTIFICATION_MESSAGE_INITIAL",
				Summary = "LOC_DIPLOMACY_DENOUNCE_NOTIFICATION_SUMMARY_INITIAL Dido",
				AlwaysUnique = true,
			},
		} }, sent)
		assert.same({}, env.printed)
	end)

	it("sends nothing about an agent's denouncement of another agent or an AI", function()
		env.SentientSystems_NoteDenouncement(AGENT, OTHER_AGENT)
		env.SentientSystems_NoteDenouncement(AGENT, AI)

		assert.same({}, sent)
	end)
end)
