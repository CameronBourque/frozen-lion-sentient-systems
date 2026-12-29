local FakeGame = require("FakeGame")
local Game = require("Game")
local Helpers = require("Helpers")

local Failed = Helpers.Failed

local RESOLVE = "Resolve the blockers first, or pass force to end the turn anyway."

local function Load(player, other)
	local env = Game.new()

	FakeGame.Install(env, { turn = 5, players = { [0] = player or {}, [1] = other } })
	Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

	return env
end

-- Returns a unit of player 0 with the ID, ready for orders when ready is true.
local function Unit(id, ready)
	return { id = id, type = "UNIT_WARRIOR", x = 7, y = 13, moves = 2, maxMoves = 2, ready = ready }
end

describe("SentientSystems_EndTurn", function()
	it("sends the Next Turn button's request with nothing blocking", function()
		local env = Load()

		assert.equal("{\"ok\":true}", env.SentientSystems_EndTurn(0))
		assert.same({ { action = env.ActionTypes.ACTION_ENDTURN } }, env.requests)
	end)

	it("fails while a blocker is left, and names its choice", function()
		local env = Load({ blockers = { "ENDTURN_BLOCKING_RESEARCH", "ENDTURN_BLOCKING_UNIT_PROMOTION" } })

		assert.equal(
			Failed(RESOLVE .. " Blockers: ENDTURN_BLOCKING_RESEARCH (the techs choice), ENDTURN_BLOCKING_UNIT_PROMOTION."),
			env.SentientSystems_EndTurn(0)
		)
		assert.same({}, env.requests)
	end)

	it("lists the units that need orders in place of the unit blockers", function()
		local env = Load({
			blockers = { "ENDTURN_BLOCKING_UNITS", "ENDTURN_BLOCKING_PRODUCTION" },
			units = { Unit(131073, true), Unit(131074), Unit(196608, true) },
		})

		assert.equal(
			Failed(RESOLVE .. " Blockers: ENDTURN_BLOCKING_PRODUCTION (the production choice). Units that need orders: 131073, 196608."),
			env.SentientSystems_EndTurn(0)
		)
	end)

	it("ends the turn when only a stale unit blocker is left", function()
		assert.equal("{\"ok\":true}", Load({ blockers = { "ENDTURN_BLOCKING_UNITS" } }).SentientSystems_EndTurn(0))
	end)

	it("ends the turn anyway with force, and lists the blockers it skipped", function()
		local env = Load({
			blockers = { "ENDTURN_BLOCKING_UNITS", "ENDTURN_BLOCKING_RESEARCH" },
			units = { Unit(131073, true) },
		})

		assert.equal(
			"{\"ok\":true,\"skipped\":{\"list\":[{\"choice\":\"techs\",\"type\":\"ENDTURN_BLOCKING_RESEARCH\"}],\"units\":[131073]}}",
			env.SentientSystems_EndTurn(0, true)
		)
		assert.same({ { action = env.ActionTypes.ACTION_ENDTURN } }, env.requests)
	end)

	it("lists no skipped blockers with force when none are left", function()
		assert.equal(
			"{\"ok\":true,\"skipped\":{\"list\":[],\"units\":[]}}",
			Load().SentientSystems_EndTurn(0, true)
		)
	end)

	it("sends one request at most in a turn, even with force", function()
		local env = Load()

		env.SentientSystems_EndTurn(0)

		assert.equal(Failed("You already ended turn 5. Wait for your next turn."), env.SentientSystems_EndTurn(0, true))
		assert.equal(1, #env.requests)
	end)

	it("sends a request again after the turn starts again", function()
		local env = Load()

		env.SentientSystems_EndTurn(0)
		env.SentientSystems_ForgetEndTurn(0)

		assert.equal("{\"ok\":true}", env.SentientSystems_EndTurn(0))
		assert.equal(2, #env.requests)
	end)

	it("sends each player's request in the same turn", function()
		local env = Load({}, {})

		env.SentientSystems_EndTurn(0)

		assert.equal("{\"ok\":true}", env.SentientSystems_EndTurn(1))
		assert.equal(2, #env.requests)
	end)

	it("still refuses a player's second request after another player's turn starts again", function()
		local env = Load({}, {})

		env.SentientSystems_EndTurn(0)
		env.SentientSystems_ForgetEndTurn(1)

		assert.equal(Failed("You already ended turn 5. Wait for your next turn."), env.SentientSystems_EndTurn(0))
	end)

	it("fails while a leader screen is open, even with force", function()
		local env = Load({ sessions = { [4] = { id = 7 } }, blockers = { "ENDTURN_BLOCKING_RESEARCH" } })
		local open = "Player 4 has a leader screen open with you. Answer it with the session response first."

		assert.equal(Failed(open), env.SentientSystems_EndTurn(0))
		assert.equal(Failed(open), env.SentientSystems_EndTurn(0, true))
		assert.same({}, env.requests)
	end)

	it("fails while a deal is waiting", function()
		local env = Load({ proposals = { [4] = { items = { { id = 2, type = "GOLD", from = 4, amount = 5 } } } } })

		assert.equal(Failed("Player 4 has a deal waiting for you. Answer it with the deal response first."), env.SentientSystems_EndTurn(0, true))
		assert.same({}, env.requests)
	end)

	it("fails for an ID with no player", function()
		assert.equal(Failed("EndTurn failed: no player 3"), Load().SentientSystems_EndTurn(3))
	end)
end)
