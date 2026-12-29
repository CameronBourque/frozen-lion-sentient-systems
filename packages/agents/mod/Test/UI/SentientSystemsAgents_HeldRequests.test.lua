local FakeGame = require("FakeGame")
local Game = require("Game")

local env
local sent
local reasons

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	sent = {}
	reasons = {}
	env.ExposedMembers = {
		SentientSystems = {
			sendHeldRequest = function(...)
				sent[#sent + 1] = { ... }

				return reasons[...]
			end,
		},
	}
	Game.run(env, "UI/SentientSystemsAgents_HeldRequests.lua")
end)

describe("SentientSystems_SendHeldRequests", function()
	it("sends the player's requests in the order they came, with the end turn last", function()
		env.SentientSystems_KeepHeldRequest("ProposePeace", 1, 4)
		env.SentientSystems_KeepHeldRequest("EndTurn", 1)
		env.SentientSystems_KeepHeldRequest("UnitAction", 1, 131073, "concert")

		env.SentientSystems_SendHeldRequests(1)

		assert.same({ { "ProposePeace", 1, 4 }, { "UnitAction", 1, 131073, "concert" }, { "EndTurn", 1 } }, sent)
		assert.same({}, env.printed)
	end)

	it("keeps each player's requests apart", function()
		env.SentientSystems_KeepHeldRequest("EndTurn", 1)
		env.SentientSystems_KeepHeldRequest("EndTurn", 2)

		env.SentientSystems_SendHeldRequests(2)

		assert.same({ { "EndTurn", 2 } }, sent)
	end)

	it("sends each request once, and nothing for a player with none", function()
		env.SentientSystems_KeepHeldRequest("EndTurn", 1)

		env.SentientSystems_SendHeldRequests(1)
		env.SentientSystems_SendHeldRequests(1)
		env.SentientSystems_SendHeldRequests(3)

		assert.equal(1, #sent)
	end)

	it("logs the reason a request didn't go out, and sends the rest", function()
		reasons.ProposePeace = "You aren't at war with player 4."
		env.SentientSystems_KeepHeldRequest("ProposePeace", 1, 4)
		env.SentientSystems_KeepHeldRequest("EndTurn", 1)

		env.SentientSystems_SendHeldRequests(1)

		assert.equal(2, #sent)
		assert.same({ "Player 1's held ProposePeace didn't go out: You aren't at war with player 4." }, env.printed)
	end)
end)

describe("with core's actions", function()
	local core
	local world

	-- Each mod's script has its own environment, as in the game.
	before_each(function()
		core = Game.new()
		world = { turn = 5, players = { [0] = {}, [1] = { met = { 4 }, atWar = { 4 } }, [4] = {} } }

		FakeGame.Install(core, world)
		Game.run(core, "Scripts/Actions/SentientSystemsCore_Actions.lua")
		core.requests = {}
		core.ExposedMembers.SentientSystems.holdRequest = env.SentientSystems_KeepHeldRequest
		env.ExposedMembers.SentientSystems.sendHeldRequest = core.SentientSystems_SendHeldRequest
	end)

	it("sends an agent's peace and end turn after the switch", function()
		core.SentientSystems_ProposePeace(1, 4)
		core.SentientSystems_EndTurn(1)

		assert.same({}, core.requests)

		world.localPlayer = 1
		env.SentientSystems_SendHeldRequests(1)

		assert.same({ send = { core.DealProposalAction.PROPOSED, 1, 4 } }, core.requests[5])
		assert.same({ action = core.ActionTypes.ACTION_ENDTURN }, core.requests[#core.requests])
	end)

	it("keeps them for the switch when it is asked too early", function()
		core.SentientSystems_ProposePeace(1, 4)
		core.SentientSystems_EndTurn(1)
		env.SentientSystems_SendHeldRequests(1)

		assert.same({}, core.requests)

		world.localPlayer = 1
		env.SentientSystems_SendHeldRequests(1)

		assert.same({ action = core.ActionTypes.ACTION_ENDTURN }, core.requests[#core.requests])
	end)
end)
