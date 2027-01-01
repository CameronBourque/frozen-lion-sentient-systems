local FakeGame = require("FakeGame")
local Game = require("Game")
local Helpers = require("Helpers")

local Failed = Helpers.Failed

local HELD = "{\"held\":true,\"ok\":true}"

-- Player 0 is at the screen, and player 1 is an agent beside them.
local function Load(agent, hasNoHold)
	local world = { turn = 5, expansion2 = true, players = { [0] = {}, [1] = agent or {}, [4] = {}, [5] = {}, [12] = { minor = { name = "LOC_A", leader = "LEADER_MINOR_CIV_SCIENTIFIC" } } } }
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

	it("is held on the next turn too when the last one never went out", function()
		local env, held, world = Load()

		env.SentientSystems_EndTurn(1)
		world.turn = 6

		assert.equal(HELD, env.SentientSystems_EndTurn(1))
		assert.same({ { "EndTurn", 1 }, { "EndTurn", 1 } }, held)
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

describe("your leader screen with an agent beside you", function()
	local GOLD = { items = { { id = 2, type = "GOLD", from = 0, amount = 5 } } }

	it("holds up none of the agent's actions, nor its end turn", function()
		local env, held = Load({ sessions = { [0] = { id = 7 } } })
		local ran = false

		env.SentientSystems_RunAction("SetResearch", function()
			ran = true
		end, 1)

		assert.is_true(ran)
		assert.equal(HELD, env.SentientSystems_EndTurn(1))
		assert.same({ { "EndTurn", 1 } }, held)
	end)

	it("isn't the agent's to read or to close", function()
		local env = Load({ sessions = { [0] = { id = 7 } } })
		local deal = Load({ proposals = { [0] = GOLD } })

		assert.same({}, env.SentientSystems_GetSessionState(env.Players[1]))
		assert.same({}, deal.SentientSystems_GetProposalState(deal.Players[1]))
		assert.equal(
			Failed("Player 0 has no leader screen open with you. The sessions section lists them."),
			env.SentientSystems_RespondToSession(1, 0, "CHOICE_EXIT")
		)
		assert.same({}, env.requests)
	end)

	it("waits for the agent once it has the seat", function()
		local env, _, world = Load({ proposals = { [0] = GOLD } })

		world.localPlayer = 1

		assert.equal(1, #env.SentientSystems_GetProposalState(env.Players[1]))
		assert.equal(
			Failed("Player 0 has a deal waiting for you. Answer it with the deal response first."),
			env.SentientSystems_RunAction("SetResearch", function() end, 1)
		)
	end)
end)

describe("a request", function()
	it("is held once until it is sent, and once more after that", function()
		local env, held = Load(AtWar())

		env.SentientSystems_ProposePeace(1, 4)

		assert.equal(HELD, env.SentientSystems_ProposePeace(1, 4))
		assert.equal(1, #held)

		env.SentientSystems_SendHeldRequest("ProposePeace", 1, 4)

		assert.equal(2, #held)
	end)

	it("fails, and isn't kept as held, when the agent players mod can't take it", function()
		local env = Load(AtWar())

		env.ExposedMembers.SentientSystems.holdRequest = function()
			error("no queue", 0)
		end

		assert.equal(Failed("ProposePeace failed: no queue"), env.SentientSystems_ProposePeace(1, 4))
		assert.is_false(env.SentientSystems_IsRequestHeld("ProposePeace", 1, 4))
	end)
end)

describe("a held request that the game refuses at the switch", function()
	local function Refused(agent, ...)
		local env, _, world = Load(agent)

		world.localPlayer = 1
		env.SentientSystems_SendHeldRequest(...)

		return env, world
	end

	it("becomes an event of its agent, with the request and the reason", function()
		local peace = Refused({ met = { 4 } }, "ProposePeace", 1, 4)
		local concert = Refused(nil, "UnitAction", 1, 9, "concert")

		assert.same({
			{ turn = 5, kind = "requestFailed", text = "Your held peace offer to player 4 didn't go out: You aren't at war with player 4." },
		}, peace.SentientSystems_GetEventMessages(1))
		assert.same({}, peace.SentientSystems_GetEventMessages(0))
		assert.same({
			{ turn = 5, kind = "requestFailed", text = "Your held concert order to unit 9 didn't go out: Player 1 has no unit 9." },
		}, concert.SentientSystems_GetEventMessages(1))
	end)

	it("is in the agent's state on its next turn", function()
		local env, world = Refused({ met = { 4 } }, "ProposePeace", 1, 4)

		Game.run(env, "Scripts/State/SentientSystemsCore_State.lua")
		world.turn = 6

		assert.is_truthy(env.SentientSystems_GetState(1):find("\"kind\":\"requestFailed\"", 1, true))
	end)

	it("adds no event when it goes out, or when it is held again", function()
		local sent = Refused(AtWar(), "ProposePeace", 1, 4)
		local early = Load(AtWar())

		early.SentientSystems_SendHeldRequest("ProposePeace", 1, 4)

		assert.same({}, sent.SentientSystems_GetEventMessages(1))
		assert.same({}, early.SentientSystems_GetEventMessages(1))
	end)

	it("adds no event for an end turn, and returns its reason", function()
		local env, _, world = Load()

		world.localPlayer = 1
		env.UI.RequestAction = function()
			error("no action", 0)
		end

		assert.equal("EndTurn failed: no action", env.SentientSystems_SendHeldRequest("EndTurn", 1))
		assert.same({}, env.SentientSystems_GetEventMessages(1))
	end)
end)

describe("a concert", function()
	local BAND_ID = 131073

	local function LoadBand(canNow)
		return Load({ units = { { id = BAND_ID, type = "UNIT_ROCK_BAND", x = 7, y = 13, moves = 3, maxMoves = 3, ready = true, canNow = canNow or { "concert" } } } })
	end

	it("is held after its checks, with no watch", function()
		local env, held = LoadBand()
		local refused, refusedHeld = LoadBand({})

		assert.equal(HELD, env.SentientSystems_UnitAction(1, BAND_ID, "concert"))
		assert.same({ { "UnitAction", 1, BAND_ID, "concert" } }, held)
		assert.same({}, env.requests)
		assert.same({}, env.SentientSystems_OpenWatches)

		refused.SentientSystems_UnitAction(1, BAND_ID, "concert")

		assert.same({}, refusedHeld)
	end)

	it("takes its band out of the units that need orders until it is sent", function()
		local env, _, world = LoadBand()

		assert.same({ BAND_ID }, env.SentientSystems_GetBlockerState(1).units)

		env.SentientSystems_UnitAction(1, BAND_ID, "concert")

		assert.same({}, env.SentientSystems_GetBlockerState(1).units)
		assert.equal(HELD, env.SentientSystems_EndTurn(1))

		world.localPlayer = 1
		env.SentientSystems_SendHeldRequest("UnitAction", 1, BAND_ID, "concert")

		assert.same({ BAND_ID }, env.SentientSystems_GetBlockerState(1).units)
	end)

	it("goes out after the switch, or returns the reason it can't", function()
		local env, _, world = LoadBand()

		world.localPlayer = 1

		assert.is_nil(env.SentientSystems_SendHeldRequest("UnitAction", 1, BAND_ID, "concert"))
		assert.equal(1, #env.requests)
		assert.equal("Player 1 has no unit 9.", env.SentientSystems_SendHeldRequest("UnitAction", 1, 9, "concert"))
	end)

	it("leaves the unit's other orders to go out at once", function()
		local env, held = LoadBand({ "skip" })

		env.SentientSystems_UnitAction(1, BAND_ID, "skip")

		assert.same({}, held)
		assert.equal(1, #env.requests)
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

	it("lets the next request go out while its own session is still open", function()
		local env, _, world = Load({ met = { 4, 5 }, atWar = { 4, 5 } })

		world.localPlayer = 1

		assert.is_nil(env.SentientSystems_SendHeldRequest("ProposePeace", 1, 4))
		assert.is_nil(env.SentientSystems_SendHeldRequest("ProposePeace", 1, 5))
		assert.same({ send = { env.DealProposalAction.PROPOSED, 1, 5 } }, env.requests[11])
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

describe("a denouncement", function()
	it("isn't held when it is of the local player", function()
		local env, held = Load({ met = { 0 } })

		assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_Denounce(1, 0)))
		assert.same({}, held)
		assert.same({ { action = { 1, 0, env.DiplomacyActionTypes.DENOUNCE } } }, env.requests)
	end)

	it("isn't held when the game can send it for any player", function()
		local env, held, world = Load({ met = { 4 } })

		world.sendsAnyAction = true
		env.ExposedMembers.SentientSystems.canDenounceAnyone = function()
			return true
		end

		assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_Denounce(1, 4)))
		assert.same({}, held)
		assert.same({ { action = { 1, 4, env.DiplomacyActionTypes.DENOUNCE } } }, env.requests)
	end)

	it("is held for any other player when the game can't, and goes out after the switch", function()
		local env, held, world = Load({ met = { 4 } })

		env.ExposedMembers.SentientSystems.canDenounceAnyone = function()
			return false
		end

		assert.equal(HELD, env.SentientSystems_Denounce(1, 4))
		assert.same({ { "Denounce", 1, 4 } }, held)
		assert.same({}, env.requests)

		world.localPlayer = 1

		assert.is_nil(env.SentientSystems_SendHeldRequest("Denounce", 1, 4))
		assert.same({ { action = { 1, 4, env.DiplomacyActionTypes.DENOUNCE } } }, env.requests)
	end)

	it("adds an event when the game no longer allows it", function()
		local env, _, world = Load({ met = { 4 }, newWars = { 4 }, diplomacy = { [4] = { invalid = { DIPLOACTION_DENOUNCE = false } } } })

		world.localPlayer = 1

		assert.equal("You are at war with player 4.", env.SentientSystems_SendHeldRequest("Denounce", 1, 4))
		assert.equal("Your held denouncement of player 4 didn't go out: You are at war with player 4.", env.SentientSystems_GetEventMessages(1)[1].text)
	end)
end)
