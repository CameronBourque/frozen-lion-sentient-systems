local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"
local END_TURN, CANCEL, OTHER = 1, 2, 3

local env
local expansion
local included
local calls

setup(function()
	Game.addMod(MODINFO)
end)

local function LoadPanel()
	Game.run(env, "UI/SentientSystemsAgents_ActionPanel.lua")
end

before_each(function()
	expansion = 2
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

	function env.include(name)
		included[#included + 1] = name
	end

	function env.IsExpansion1Active()
		return expansion == 1
	end

	function env.IsExpansion2Active()
		return expansion == 2
	end
end)

describe("the turn panel", function()
	it("starts from the panel of the expansion in play", function()
		for number, panel in pairs({ [0] = "ActionPanel", "ActionPanel_Expansion1", "ActionPanel_Expansion2" }) do
			expansion = number
			included = {}
			LoadPanel()

			assert.same({ "Civ6Common", panel }, included)
		end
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

	it("sends any other request, and keeps the game's other calls", function()
		LoadPanel()
		env.UI.RequestAction(OTHER)

		assert.same({ { OTHER } }, calls)
		assert.is_true(env.UI.CanEndTurn())
	end)

	it("is replaced only in games from the lobby, after the expansions", function()
		local file = assert(io.open(MODINFO))
		local action = file:read("*a"):match('<ReplaceUIScript (id="SentientSystemsAgents_ActionPanel".-)</ReplaceUIScript>')

		file:close()

		assert.is_truthy(action:find('criteria="SentientSystemsAgents_FromLobby"', 1, true))
		assert.is_truthy(action:find("<LoadOrder>1000</LoadOrder>", 1, true))
		assert.is_truthy(action:find("<LuaContext>ActionPanel</LuaContext>", 1, true))
		assert.is_truthy(action:find("<LuaReplace>UI/SentientSystemsAgents_ActionPanel.lua</LuaReplace>", 1, true))
	end)
end)
