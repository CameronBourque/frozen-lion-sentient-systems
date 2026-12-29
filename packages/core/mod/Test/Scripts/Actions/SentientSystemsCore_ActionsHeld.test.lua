local FakeGame = require("FakeGame")
local Game = require("Game")
local Helpers = require("Helpers")

local Failed = Helpers.Failed

local HELD = "{\"held\":true,\"ok\":true}"

-- Player 0 is at the screen, and player 1 is an agent beside them.
local function Load(agent, hasNoHold)
	local world = { turn = 5, players = { [0] = {}, [1] = agent or {}, [4] = {}, [12] = { minor = { name = "LOC_A", leader = "LEADER_MINOR_CIV_SCIENTIFIC" } } } }
	local env = Game.new()
	local held = {}

	FakeGame.Install(env, world)
	Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")
	env.requests = {}

	if not hasNoHold then
		env.ExposedMembers.SentientSystems.holdRequest = function(...)
			held[#held + 1] = { ... }
		end
	end

	return env, held, world
end

local function AtWar(changes)
	return Helpers.With({ met = { 4, 12 }, atWar = { 4, 12 } }, changes or {})
end

describe("an end turn", function()
	it("is held for an agent that isn't the local player, and prints nothing", function()
		local env, held = Load()

		assert.equal(HELD, env.SentientSystems_EndTurn(1))
		assert.same({ { "EndTurn", 1 } }, held)
		assert.same({}, env.requests)
		assert.same({}, env.printed)
	end)

	it("lists the blockers it skipped when it is forced", function()
		local env = Load({ blockers = { "ENDTURN_BLOCKING_RESEARCH" } })

		assert.equal(
			"{\"held\":true,\"ok\":true,\"skipped\":{\"list\":[{\"choice\":\"techs\",\"type\":\"ENDTURN_BLOCKING_RESEARCH\"}],\"units\":[]}}",
			env.SentientSystems_EndTurn(1, true)
		)
	end)

	it("isn't held after a failed check, or a second time in the turn", function()
		local blocked, blockedHeld = Load({ blockers = { "ENDTURN_BLOCKING_RESEARCH" } })
		local env, held = Load()

		blocked.SentientSystems_EndTurn(1)
		env.SentientSystems_EndTurn(1)

		assert.same({}, blockedHeld)
		assert.equal(Failed("You already ended turn 5. Wait for your next turn."), env.SentientSystems_EndTurn(1))
		assert.equal(1, #held)
	end)

	it("goes out at once for the local player, or with no agent players mod", function()
		local env, held = Load()
		local alone = Load(nil, true)

		assert.equal("{\"ok\":true}", env.SentientSystems_EndTurn(0))
		assert.equal("{\"ok\":true}", alone.SentientSystems_EndTurn(1))
		assert.same({}, held)
		assert.equal(1, #env.requests)
		assert.equal(1, #alone.requests)
	end)

	it("goes out after the switch, even with a new blocker and a leader screen open", function()
		local env, held, world = Load({ blockers = { "ENDTURN_BLOCKING_RESEARCH" }, sessions = { [4] = { id = 7 } } })

		world.localPlayer = 1

		assert.is_nil(env.SentientSystems_SendHeldRequest("EndTurn", 1))
		assert.same({ { action = env.ActionTypes.ACTION_ENDTURN } }, env.requests)
		assert.same({}, held)
	end)

	it("is held again when it is sent with another player in the seat", function()
		local env, held = Load()

		env.SentientSystems_SendHeldRequest("EndTurn", 1)

		assert.same({}, env.requests)
		assert.same({ { "EndTurn", 1 } }, held)
	end)
end)

describe("a peace offer", function()
	it("is held for a major civ, with no watch", function()
		local env, held = Load(AtWar())

		assert.equal(HELD, env.SentientSystems_ProposePeace(1, 4))
		assert.same({ { "ProposePeace", 1, 4 } }, held)
		assert.same({}, env.requests)
		assert.same({}, env.SentientSystems_OpenWatches)
	end)

	it("isn't held for a city-state", function()
		local env, held = Load(AtWar())

		assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_ProposePeace(1, 12)))
		assert.same({}, held)
		assert.equal(1, #env.requests)
	end)

	it("isn't held after a failed check", function()
		local env, held = Load(AtWar({ diplomacy = { [4] = { noPeace = { "LOC_A" } } } }))

		assert.equal(Failed("LOC_A"), env.SentientSystems_ProposePeace(1, 4))
		assert.same({}, held)
	end)

	it("goes out after the switch, with no watch", function()
		local env, _, world = Load(AtWar())

		world.localPlayer = 1

		assert.is_nil(env.SentientSystems_SendHeldRequest("ProposePeace", 1, 4))
		assert.same({ send = { env.DealProposalAction.PROPOSED, 1, 4 } }, env.requests[5])
		assert.same({}, env.SentientSystems_OpenWatches)
	end)

	it("returns the reason when the game no longer allows it, or a leader screen waits", function()
		local peace, _, peaceWorld = Load({ met = { 4 } })
		local open, _, openWorld = Load(AtWar({ sessions = { [4] = { id = 7 } } }))

		peaceWorld.localPlayer = 1
		openWorld.localPlayer = 1

		assert.equal("You aren't at war with player 4.", peace.SentientSystems_SendHeldRequest("ProposePeace", 1, 4))
		assert.equal(
			"Player 4 has a leader screen open with you. Answer it with the session response first.",
			open.SentientSystems_SendHeldRequest("ProposePeace", 1, 4)
		)
		assert.same({}, peace.requests)
		assert.same({}, open.requests)
	end)
end)
