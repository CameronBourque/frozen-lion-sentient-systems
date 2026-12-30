local Game = require("Game")

local END_TURN, CANCEL, OTHER = 1, 2, 3
local YOU, AGENT = 0, 1

local env
local seatID
local included
local calls

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

local function LoadPanel()
	Game.run(env, "UI/SentientSystemsAgents_ActionPanel.lua")
end

before_each(function()
	seatID = YOU
	included = {}
	calls = {}

	env = Game.new()
	env.ActionTypes = { ACTION_ENDTURN = END_TURN, ACTION_UNREADYTURN = CANCEL }
	env.LuaEvents = {
		SentientSystemsAgents_EndTurn = function()
			calls[#calls + 1] = "end turn"
		end,
		SentientSystemsAgents_CancelEndTurn = function()
			calls[#calls + 1] = "cancel"
		end,
	}
	env.UI = {
		RequestAction = function(...)
			calls[#calls + 1] = { ... }

			return "the game's"
		end,
		CanEndTurn = function()
			return true
		end,
	}

	env.Game = {
		GetLocalPlayer = function()
			return seatID
		end,
	}
	env.ExposedMembers = { SentientSystemsAgents = { viewerID = YOU } }

	local include = env.include

	function env.include(name)
		included[name] = true
		include(name)
	end

	function env.IsExpansion2Active()
		return true
	end
end)

describe("the turn panel", function()
	it("starts from the game's own panel, which reads the viewer", function()
		LoadPanel()
		seatID = AGENT

		assert.is_true(included.ActionPanel_Expansion2)
		assert.equal(YOU, env.Game.GetLocalPlayer())
	end)

	it("tells of your end turn, then sends it as it was", function()
		LoadPanel()

		assert.equal("the game's", env.UI.RequestAction(END_TURN, { REASON = "UserForced" }))
		assert.same({ "end turn", { END_TURN, { REASON = "UserForced" } } }, calls)
	end)

	it("tells of your cancel, then sends it", function()
		LoadPanel()
		env.UI.RequestAction(CANCEL)

		assert.same({ "cancel", { CANCEL } }, calls)
	end)

	it("sends no end turn and no cancel while an agent has the seat", function()
		LoadPanel()
		seatID = AGENT
		env.UI.RequestAction(END_TURN)
		env.UI.RequestAction(CANCEL)
		assert.same({}, calls)

		env.UI.RequestAction(OTHER)
		assert.same({ { OTHER } }, calls)
	end)

	it("sends any other request, and keeps the game's other calls", function()
		LoadPanel()
		env.UI.RequestAction(OTHER)

		assert.same({ { OTHER } }, calls)
		assert.is_true(env.UI.CanEndTurn())
	end)
end)
