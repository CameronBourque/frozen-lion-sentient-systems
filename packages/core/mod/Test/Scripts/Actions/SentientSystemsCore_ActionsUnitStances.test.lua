local FakeGame = require("FakeGame")
local Game = require("Game")
local Helpers = require("Helpers")

local Failed, With = Helpers.Failed, Helpers.With

local SCOUT = { id = 196608, type = "UNIT_SCOUT", x = 10, y = 10, moves = 3, paths = { { x = 11, y = 10 }, { x = 40, y = 40 } } }

-- Returns an environment with the actions loaded into a fake game that has
-- player 0 with the unit, who sees the given tiles.
local function Load(unit, visible)
	local env = Game.new()

	FakeGame.Install(env, { players = { [0] = { units = { unit }, visible = visible } } })
	Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

	return env
end

describe("the stance, wake, delete, plunder, and promote actions", function()
	local KNIGHT = { id = 6160397, type = "UNIT_KNIGHT", x = 10, y = 10, moves = 2 }

	-- Returns the unit with the actions that the game's checks allow.
	local function Allowing(actions, changes)
		return With(With(KNIGHT, { canEver = actions, canNow = actions }), changes or {})
	end

	it("requests each stance operation the game allows", function()
		local operations = { fortify = "FORTIFY", sleep = "SLEEP", skip = "SKIP_TURN", alert = "ALERT", heal = "HEAL", explore = "AUTOMATE_EXPLORE" }

		for action, operation in pairs(operations) do
			local env = Load(Allowing({ action }))
			local hash = env.GameInfo.UnitOperations["UNITOPERATION_" .. operation].Hash

			assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_UnitAction(0, KNIGHT.id, action)))
			assert.same({ { unit = KNIGHT.id, operation = hash } }, env.requests)
		end
	end)

	it("requests the wake and delete commands the game allows", function()
		local wake = Load(Allowing({ "wake" }, { activity = "HOLD" }))
		local delete = Load(Allowing({ "delete" }))

		assert.equal("{\"ok\":true}", Helpers.Unwatched(wake.SentientSystems_UnitAction(0, KNIGHT.id, "wake")))
		assert.same({ { unit = KNIGHT.id, command = wake.UnitCommandTypes.WAKE } }, wake.requests)
		assert.equal("{\"ok\":true}", Helpers.Unwatched(delete.SentientSystems_UnitAction(0, KNIGHT.id, "delete")))
		assert.same({ { unit = KNIGHT.id, command = delete.UnitCommandTypes.DELETE } }, delete.requests)
	end)

	it("fails for a stance the unit could never take", function()
		local env = Load(KNIGHT)

		assert.equal(Failed("This kind of unit can't fortify."), env.SentientSystems_UnitAction(0, KNIGHT.id, "fortify"))
		assert.equal(Failed("This kind of unit can't delete."), env.SentientSystems_UnitAction(0, KNIGHT.id, "delete"))
		assert.same({}, env.requests)
	end)

	it("fails for a stance the unit can't take now", function()
		local env = Load(With(KNIGHT, { canEver = { "fortify" } }))

		assert.equal(Failed("The unit can't fortify now."), env.SentientSystems_UnitAction(0, KNIGHT.id, "fortify"))
		assert.same({}, env.requests)
	end)

	it("requests the plunder command for a unit the game lets plunder now", function()
		local env = Load(Allowing({ "plunder" }))

		assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_UnitAction(0, KNIGHT.id, "plunder")))
		assert.same({ { unit = KNIGHT.id, command = env.UnitCommandTypes.PLUNDER_TRADE_ROUTE } }, env.requests)
	end)

	it("fails to plunder for a unit with no strength", function()
		assert.equal(Failed("This kind of unit can't plunder."), Load(With(KNIGHT, { type = "UNIT_SCOUT" })).SentientSystems_UnitAction(0, KNIGHT.id, "plunder"))
	end)

	describe("a unit that shares its tile", function()
		local CHARIOT = { id = 655365, type = "UNIT_HEAVY_CHARIOT", x = 10, y = 10, moves = 3 }

		-- Returns the knight's reason for the order, with player 0's other
		-- units, and player 1's.
		local function OrderWith(action, own, theirs)
			local env = Game.new()
			local units = { KNIGHT }

			for _, unit in ipairs(own) do
				units[#units + 1] = unit
			end

			FakeGame.Install(env, { players = { [0] = { units = units }, [1] = { units = theirs or {} } } })
			Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

			return env.SentientSystems_UnitAction(0, KNIGHT.id, action)
		end

		local STACKED = "The unit shares its tile with your UNIT_HEAVY_CHARIOT 655365, and two units of its class can't take orders"
			.. " on one tile. Move one of them to another tile first."

		it("says to move one off the tile, for another of the player's units of its class", function()
			assert.equal(Failed(STACKED), OrderWith("fortify", { CHARIOT }))
			assert.equal(Failed(STACKED), OrderWith("skip", { CHARIOT }))
		end)

		it("blames the kind of unit as before, for a unit on another tile, another class, or another player", function()
			local KIND = Failed("This kind of unit can't fortify.")

			assert.equal(KIND, OrderWith("fortify", { With(CHARIOT, { x = 11 }) }))
			assert.equal(KIND, OrderWith("fortify", { { id = 7, type = "UNIT_BUILDER", x = 10, y = 10, formationClass = "FORMATION_CLASS_CIVILIAN" } }))
			assert.equal(KIND, OrderWith("fortify", {}, { CHARIOT }))
		end)

		it("gives a tile reason first, as the unit having no moves", function()
			local env = Game.new()

			FakeGame.Install(env, { players = { [0] = { units = { With(KNIGHT, { moves = 0 }), CHARIOT } } } })
			Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

			assert.equal(Failed("The unit has no moves left."), env.SentientSystems_UnitAction(0, KNIGHT.id, "plunder"))
		end)

		-- Returns the reason the first unit can't fortify, with the second on
		-- its tile, both player 0's.
		local function Pair(first, second)
			local env = Game.new()

			FakeGame.Install(env, { players = { [0] = { units = { first, second } } } })
			Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

			return env.SentientSystems_UnitAction(0, first.id, "fortify")
		end

		local BUILDER = { id = 7, type = "UNIT_BUILDER", x = 10, y = 10, formationClass = "FORMATION_CLASS_CIVILIAN" }

		it("counts two civilians on the main layer", function()
			assert.equal(
				Failed("The unit shares its tile with your UNIT_BUILDER 8, and two units of its class can't take orders on one tile. Move one of them to another tile first."),
				Pair(BUILDER, With(BUILDER, { id = 8 }))
			)
		end)

		it("doesn't count a unit on a layer of its own, such as a trader's, either way", function()
			local TRADER = { id = 9, type = "UNIT_TRADER", x = 10, y = 10, formationClass = "FORMATION_CLASS_CIVILIAN", layer = "trade" }
			local KIND = Failed("This kind of unit can't fortify.")

			assert.equal(KIND, Pair(BUILDER, TRADER))
			assert.equal(KIND, Pair(TRADER, BUILDER))
		end)

		it("doesn't count air units, which share a city or a carrier", function()
			local FIGHTER = { id = 10, type = "UNIT_FIGHTER", x = 10, y = 10, formationClass = "FORMATION_CLASS_AIR" }

			assert.equal(Failed("This kind of unit can't fortify."), Pair(FIGHTER, With(FIGHTER, { id = 11 })))
		end)
	end)

	describe("the plunder reason", function()
		local TRADER = { id = 100, type = "UNIT_TRADER", x = 10, y = 10, trader = true }

		-- Returns the reason the knight can't plunder, with player 1's trader
		-- on the tile when given, and player 0 at war with the players in
		-- atWar.
		local function Plunder(knight, trader, atWar)
			local env = Game.new()

			FakeGame.Install(env, { players = { [0] = { units = { knight }, atWar = atWar }, [1] = { units = { trader } } } })
			Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

			return env.SentientSystems_UnitAction(0, knight.id, "plunder")
		end

		it("says the unit has no moves left first", function()
			assert.equal(Failed("The unit has no moves left."), Plunder(With(KNIGHT, { moves = 0 }), TRADER, { 1 }))
		end)

		it("says no trader is on the tile, for an empty tile and the player's own units", function()
			assert.equal(Failed("No trader of another player is on the tile."), Plunder(KNIGHT, nil, { 1 }))
			assert.equal(Failed("No trader of another player is on the tile."), Plunder(KNIGHT, With(TRADER, { x = 11 }), { 1 }))
		end)

		it("says no trader is of a player at war, for a trader at peace", function()
			assert.equal(Failed("No trader on the tile is of a player at war with you."), Plunder(KNIGHT, TRADER, {}))
		end)

		it("says the route is immune for a trader at war with the immunity ability", function()
			assert.equal(Failed("The trade route on the tile is immune to plunder."), Plunder(KNIGHT, With(TRADER, { abilities = { "ABILITY_ECONOMIC_GOLDEN_AGE_PLUNDER_IMMUNITY" } }), { 1 }))
		end)

		it("gives the general reason for a trader at war without it", function()
			assert.equal(Failed("The unit can't plunder now."), Plunder(KNIGHT, TRADER, { 1 }))
		end)
	end)

	describe("the alert reason", function()
		local ADMIRAL = { id = 300, type = "UNIT_GREAT_ADMIRAL", x = 12, y = 10 }

		-- Returns the reason the knight can't go on alert, with player 1's
		-- unit when given, and player 0 at war with the players in atWar.
		local function Alert(knight, enemy, atWar)
			local env = Game.new()

			FakeGame.Install(env, { players = { [0] = { units = { knight }, atWar = atWar }, [1] = { units = { enemy } } } })
			Game.run(env, "Scripts/Actions/SentientSystemsCore_Actions.lua")

			return env.SentientSystems_UnitAction(0, knight.id, "alert")
		end

		local REFUSED = "An enemy unit at (12, 10) is in the unit's sight, so it can't go on alert."
		local KNIGHT_AWAKE = With(KNIGHT, { canEver = { "alert" }, canNow = { "fortify" } })

		it("names the enemy in sight, even a civilian, and the order the unit can take instead", function()
			assert.equal(Failed(REFUSED .. " It can fortify instead."), Alert(KNIGHT_AWAKE, ADMIRAL, { 1 }))
			assert.equal(Failed(REFUSED .. " It can sleep instead."), Alert(With(KNIGHT_AWAKE, { canNow = { "sleep" } }), ADMIRAL, { 1 }))
		end)

		it("names no other order when the unit can take neither", function()
			assert.equal(Failed(REFUSED), Alert(With(KNIGHT_AWAKE, { canNow = {} }), ADMIRAL, { 1 }))
		end)

		it("gives the general reason for an enemy out of sight, unseen, or at peace", function()
			local general = Failed("The unit can't alert now.")

			assert.equal(general, Alert(KNIGHT_AWAKE, With(ADMIRAL, { x = 13 }), { 1 }))
			assert.equal(general, Alert(With(KNIGHT_AWAKE, { sight = 3 }), With(ADMIRAL, { x = 14 }), { 1 }))
			assert.equal(general, Alert(KNIGHT_AWAKE, With(ADMIRAL, { hidden = true }), { 1 }))
			assert.equal(general, Alert(KNIGHT_AWAKE, ADMIRAL, {}))
		end)

		it("counts a longer sight range", function()
			assert.equal(Failed("An enemy unit at (13, 10) is in the unit's sight, so it can't go on alert. It can fortify instead."),
				Alert(With(KNIGHT_AWAKE, { sight = 3 }), With(ADMIRAL, { x = 13 }), { 1 }))
		end)
	end)

	describe("the skip reason", function()
		-- The knight fails skip's loose check too, as a fortified unit does.
		local FORTIFIED = With(KNIGHT, { fortifyTurns = 2, canNow = { "fortify" } })
		local REFUSED = "The unit is awake but still fortified, and it can't skip until it moves."

		it("says an awake unit is still fortified, and names the order it can take instead", function()
			assert.equal(Failed(REFUSED .. " It can fortify instead."), Load(FORTIFIED).SentientSystems_UnitAction(0, KNIGHT.id, "skip"))
		end)

		it("names no other order when the unit can take neither", function()
			assert.equal(Failed(REFUSED), Load(With(FORTIFIED, { canNow = {} })).SentientSystems_UnitAction(0, KNIGHT.id, "skip"))
		end)

		it("gives the general reason, not the kind's, for a unit that isn't fortified", function()
			assert.equal(Failed("The unit can't skip now."), Load(KNIGHT).SentientSystems_UnitAction(0, KNIGHT.id, "skip"))
		end)
	end)

	it("tells a unit that isn't awake to wake first, when the game would wake it", function()
		for activity, text in pairs({ SLEEP = "sleeping", HOLD = "skipping its turn", SENTRY = "fortified or on alert" }) do
			local env = Load(With(KNIGHT, { activity = activity, canEver = { "fortify", "wake" }, canNow = { "wake" } }))

			assert.equal(Failed("The unit is " .. text .. ". Wake it first."), env.SentientSystems_UnitAction(0, KNIGHT.id, "fortify"))
		end
	end)

	it("doesn't tell a unit to wake when the game won't wake it", function()
		local env = Load(With(KNIGHT, { activity = "OPERATION", canEver = { "fortify" } }))

		assert.equal(Failed("The unit is busy with an order."), env.SentientSystems_UnitAction(0, KNIGHT.id, "fortify"))
	end)

	it("lets a unit that isn't awake take the order that the game allows, such as alert", function()
		assert.equal("{\"ok\":true}", Helpers.Unwatched(Load(Allowing({ "alert" }, { activity = "SENTRY" })).SentientSystems_UnitAction(0, KNIGHT.id, "alert")))
	end)

	it("fails to wake a unit that is awake, or that the game won't wake", function()
		assert.equal(Failed("The unit is already awake."), Load(With(KNIGHT, { canEver = { "wake" } })).SentientSystems_UnitAction(0, KNIGHT.id, "wake"))
		assert.equal(Failed("The unit can't wake now."), Load(With(KNIGHT, { activity = "SLEEP", canEver = { "wake" } })).SentientSystems_UnitAction(0, KNIGHT.id, "wake"))
	end)

	it("cancels an auto-explore or a queued move that wake can't stop", function()
		local env = Load(With(KNIGHT, { canNow = { "cancel" } }))

		assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_UnitAction(0, KNIGHT.id, "wake")))
		assert.same({ { unit = KNIGHT.id, command = env.UnitCommandTypes.CANCEL } }, env.requests)
	end)

	it("wakes a unit that the game would both wake and cancel", function()
		local env = Load(Allowing({ "wake", "cancel" }, { activity = "SLEEP" }))

		assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_UnitAction(0, KNIGHT.id, "wake")))
		assert.same({ { unit = KNIGHT.id, command = env.UnitCommandTypes.WAKE } }, env.requests)
	end)

	it("never cancels a spy's mission", function()
		local env = Load(With(KNIGHT, { type = "UNIT_SPY", activity = "OPERATION", canEver = { "wake" }, canNow = { "cancel" } }))

		assert.equal(Failed("The unit can't wake now."), env.SentientSystems_UnitAction(0, KNIGHT.id, "wake"))
		assert.same({}, env.requests)
	end)

	describe("promote", function()
		local CARAVEL = With(KNIGHT, { type = "UNIT_CARAVEL", experience = { points = 45, nextLevel = 45, promotions = {}, available = { "PROMOTION_HELMSMAN", "PROMOTION_REINFORCED_HULL" } } })

		it("requests the promotion by its index", function()
			local env = Load(CARAVEL)
			local index

			for i = 0, #env.GameInfo.UnitPromotions do
				if env.GameInfo.UnitPromotions[i].UnitPromotionType == "PROMOTION_REINFORCED_HULL" then
					index = env.GameInfo.UnitPromotions[i].Index
				end
			end

			assert.equal("{\"ok\":true}", Helpers.Unwatched(env.SentientSystems_UnitAction(0, KNIGHT.id, "promote", nil, nil, "PROMOTION_REINFORCED_HULL")))
			assert.same({ { unit = KNIGHT.id, command = env.UnitCommandTypes.PROMOTE, parameters = { [env.UnitCommandTypes.PARAM_PROMOTION_TYPE] = index } } }, env.requests)
		end)

		it("fails for a promotion the unit can't take, and lists the ones it can", function()
			local env = Load(CARAVEL)

			assert.equal(Failed("The unit can't take PROMOTION_AMBUSH. It can take PROMOTION_HELMSMAN, PROMOTION_REINFORCED_HULL."), env.SentientSystems_UnitAction(0, KNIGHT.id, "promote", nil, nil, "PROMOTION_AMBUSH"))
			assert.equal(Failed("The unit can't take nil. It can take PROMOTION_HELMSMAN, PROMOTION_REINFORCED_HULL."), env.SentientSystems_UnitAction(0, KNIGHT.id, "promote"))
			assert.same({}, env.requests)
		end)

		it("fails for a unit with no promotion to pick", function()
			assert.equal(Failed("The unit has no promotion to pick."), Load(KNIGHT).SentientSystems_UnitAction(0, KNIGHT.id, "promote", nil, nil, "PROMOTION_AMBUSH"))
		end)
	end)
end)
