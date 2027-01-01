local FakeGame = require("FakeGame")
local Game = require("Game")

local env
local sent
local reasons
local turn

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	sent = {}
	reasons = {}
	turn = 5
	env.Game = {
		GetCurrentGameTurn = function()
			return turn
		end,
	}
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
	it("sends the player's requests in the order they came, and leaves the end turn", function()
		env.SentientSystems_KeepHeldRequest("ProposePeace", 1, 4)
		env.SentientSystems_KeepHeldRequest("EndTurn", 1)
		env.SentientSystems_KeepHeldRequest("UnitAction", 1, 131073, "concert")

		env.SentientSystems_SendHeldRequests(1)

		assert.same({ { "ProposePeace", 1, 4 }, { "UnitAction", 1, 131073, "concert" } }, sent)
		assert.same({}, env.printed)
	end)

	it("keeps each player's requests apart, and sends each once", function()
		env.SentientSystems_KeepHeldRequest("ProposePeace", 1, 4)
		env.SentientSystems_KeepHeldRequest("ProposePeace", 2, 4)

		env.SentientSystems_SendHeldRequests(2)
		env.SentientSystems_SendHeldRequests(2)
		env.SentientSystems_SendHeldRequests(3)

		assert.same({ { "ProposePeace", 2, 4 } }, sent)
	end)

	it("sends the rest after one that core refuses, and leaves the reason to core", function()
		reasons.ProposePeace = "You aren't at war with player 4."
		env.SentientSystems_KeepHeldRequest("ProposePeace", 1, 4)
		env.SentientSystems_KeepHeldRequest("UnitAction", 1, 131073, "concert")

		env.SentientSystems_SendHeldRequests(1)

		assert.equal(2, #sent)
		assert.same({}, env.printed)
	end)
end)

describe("SentientSystems_SendEndTurn", function()
	it("logs the reason an end turn didn't go out", function()
		reasons.EndTurn = "EndTurn failed: no action"

		env.SentientSystems_SendEndTurn(1)

		assert.same({ "Player 1's held end turn didn't go out: EndTurn failed: no action" }, env.printed)
	end)
end)

describe("SentientSystems_IsTurnDone", function()
	it("holds from an agent's end turn to the next game turn, sent or not", function()
		env.SentientSystems_KeepHeldRequest("ProposePeace", 1, 4)

		assert.is_false(env.SentientSystems_IsTurnDone(1))

		env.SentientSystems_KeepHeldRequest("EndTurn", 1)

		assert.is_true(env.SentientSystems_IsTurnDone(1))
		assert.is_false(env.SentientSystems_IsTurnDone(2))

		env.SentientSystems_SendEndTurn(1)

		assert.same({ { "EndTurn", 1 } }, sent)
		assert.is_true(env.SentientSystems_IsTurnDone(1))

		turn = 6

		assert.is_false(env.SentientSystems_IsTurnDone(1))
	end)

	it("starts over for a World Congress, which meets in the same game turn", function()
		local isInSession = false

		env.Game.GetWorldCongress = function()
			return {
				IsInSession = function()
					return isInSession
				end,
			}
		end
		env.SentientSystems_KeepHeldRequest("EndTurn", 1)
		isInSession = true

		assert.is_false(env.SentientSystems_IsTurnDone(1))

		env.SentientSystems_KeepHeldRequest("EndTurn", 1)

		-- The session closes before the turn number changes.
		isInSession = false

		assert.is_true(env.SentientSystems_IsTurnDone(1))
		assert.is_false(env.SentientSystems_IsTurnDone(2))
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
		env.SentientSystems_SendEndTurn(1)

		assert.same({ send = { core.DealProposalAction.PROPOSED, 1, 4 } }, core.requests[5])
		assert.same({ action = core.ActionTypes.ACTION_ENDTURN }, core.requests[#core.requests])
	end)

	it("counts an agent as done again on the turn after an end turn that never went out", function()
		core.SentientSystems_EndTurn(1)
		turn, world.turn = 6, 6

		assert.is_false(env.SentientSystems_IsTurnDone(1))

		core.SentientSystems_EndTurn(1)

		assert.is_true(env.SentientSystems_IsTurnDone(1))
	end)

	it("keeps them for the switch when it is asked too early", function()
		core.SentientSystems_ProposePeace(1, 4)
		core.SentientSystems_EndTurn(1)
		env.SentientSystems_SendHeldRequests(1)

		assert.same({}, core.requests)

		world.localPlayer = 1
		env.SentientSystems_SendHeldRequests(1)
		env.SentientSystems_SendEndTurn(1)

		assert.same({ action = core.ActionTypes.ACTION_ENDTURN }, core.requests[#core.requests])
	end)
end)
