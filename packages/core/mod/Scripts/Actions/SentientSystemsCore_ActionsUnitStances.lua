-- The unit orders that need no tile: stances, wake, delete, plunder, and
-- promote. The calls are in docs/findings/actions/.

-- The event that shows a stance's or a wake's effect. See
-- docs/findings/actions/action-timing.md.
local ACTIVITY_CHANGED = "UnitActivityChanged"

-- Returns a visible enemy unit within the unit's sight range, or nil. Every
-- player at war counts. IsAtWarWith was true for the barbarians and the free
-- cities in a running game.
local function FindEnemyInSight(unit)
	local playerID = unit:GetOwner()
	local diplomacy = Players[playerID]:GetDiplomacy()
	local range = GameInfo.Units[unit:GetUnitType()].BaseSightRange

	for _, player in ipairs(PlayerManager.GetAlive()) do
		if diplomacy:IsAtWarWith(player:GetID()) then
			for _, other in player:GetUnits():Members() do
				local near = Map.GetPlotDistance(unit:GetX(), unit:GetY(), other:GetX(), other:GetY()) <= range

				if near and PlayersVisibility[playerID]:IsUnitVisible(other) then
					return other
				end
			end
		end
	end

	return nil
end

-- The orders that keep a unit in place, for the reasons alert and skip can't
-- start.
local HOLDS = { "fortify", "sleep" }

-- Returns the reason with the first order of HOLDS the game allows the unit
-- now, or the reason alone.
local function AddHold(unit, reason)
	for _, hold in ipairs(HOLDS) do
		local hash = GameInfo.UnitOperations["UNITOPERATION_" .. hold:upper()].Hash

		if UnitManager.CanStartOperation(unit, hash, nil, false, OperationResultsTypes.NO_TARGETS) then
			return reason .. " It can " .. hold .. " instead."
		end
	end

	return reason
end

-- Returns why an awake unit can't go on alert, or nil when nothing here
-- explains it. The game refuses alert while an enemy unit is in the unit's
-- sight, even a civilian. See docs/findings/actions/unit-orders/stances.md.
local function GetAlertHint(unit)
	local enemy = FindEnemyInSight(unit)

	if enemy == nil then
		return nil
	end

	return AddHold(unit, "An enemy unit at (" .. enemy:GetX() .. ", " .. enemy:GetY() .. ") is in the unit's sight,"
		.. " so it can't go on alert.")
end

-- Returns why an awake unit can't skip its turn, or nil when nothing here
-- explains it. A unit woken from fortify or alert keeps its fortify turns
-- until it moves, and the game refuses skip, even in the loose check, until
-- then. See docs/findings/actions/unit-orders/stances.md.
local function GetSkipHint(unit)
	if unit:GetFortifyTurns() <= 0 then
		return nil
	end

	return AddHold(unit, "The unit is awake but still fortified, and it can't skip until it moves.")
end

-- Every kind of unit can skip, since skip's loose check fails for a
-- fortified unit too.
local function CanAlwaysSkip()
	return true
end

-- The stance actions, by action name, as unit operations, with the event that
-- shows each one's effect where a running game confirmed it. UnitPanel.lua
-- reads each hash from GameInfo.UnitOperations, because UnitOperationTypes
-- lacks sleep, skip, and heal. Explore is the panel's auto-explore. hint is the
-- reason for a refusal that the game's checks don't give, and kind whether the
-- kind of unit could ever take the stance, as SentientSystems_DoOperation
-- takes them.
local STANCES = {
	fortify = { operation = "UNITOPERATION_FORTIFY", event = ACTIVITY_CHANGED },
	sleep = { operation = "UNITOPERATION_SLEEP", event = ACTIVITY_CHANGED },
	skip = { operation = "UNITOPERATION_SKIP_TURN", hint = GetSkipHint, kind = CanAlwaysSkip },
	alert = { operation = "UNITOPERATION_ALERT", event = ACTIVITY_CHANGED, hint = GetAlertHint },
	heal = { operation = "UNITOPERATION_HEAL", event = ACTIVITY_CHANGED },
	explore = { operation = "UNITOPERATION_AUTOMATE_EXPLORE" },
}

-- How the reasons say an action, when its name is not the verb.
local VERBS = {
	found_city = "found a city",
	activate = "activate a great person",
	found_religion = "found a religion",
	spread_religion = "spread a religion",
	remove_heresy = "remove a heresy",
	heal_followers = "heal followers",
	evangelize_belief = "evangelize a belief",
	launch_inquisition = "launch an inquisition",
	condemn_heretic = "condemn a heretic",
	harvest_wonder = "harvest a wonder",
	improve = "build improvements",
	build_road = "build roads",
	remove_feature = "remove features",
	harvest = "harvest resources",
	remove_improvement = "remove improvements",
	clear_fallout = "clear fallout",
	concert = "perform a concert",
}

-- What a unit is doing, by activity, for the reason it can't take an order.
-- A unit that is awake has no entry.
local ACTIVITIES = {}

-- Returns what the unit is doing, or nil when it is awake.
local function GetActivityText(unit)
	if next(ACTIVITIES) == nil then
		ACTIVITIES[ActivityTypes.ACTIVITY_SLEEP] = "sleeping"
		ACTIVITIES[ActivityTypes.ACTIVITY_HOLD] = "skipping its turn"
		ACTIVITIES[ActivityTypes.ACTIVITY_SENTRY] = "fortified or on alert"
		ACTIVITIES[ActivityTypes.ACTIVITY_OPERATION] = "busy with an order"
	end

	return ACTIVITIES[UnitManager.GetActivityType(unit)]
end

-- Air units share a city or a carrier by design.
local STACKING_CLASSES = { FORMATION_CLASS_AIR = true }

-- Returns another of the player's units on the unit's tile in the same
-- formation class, or nil. Two can share a tile only until one moves, such as
-- after a unit is bought in a city that a unit already holds. GetUnitsInPlot
-- lists only the main layer, so the religious units, traders, and spies, which
-- share tiles freely on their own layers, are never stacked. See
-- docs/findings/actions/stacked-units.md.
local function GetStackedUnit(unit)
	local class = GameInfo.Units[unit:GetUnitType()].FormationClass
	local isListed, stacked = false, nil

	if STACKING_CLASSES[class] then
		return nil
	end

	for _, other in ipairs(Units.GetUnitsInPlot(Map.GetPlot(unit:GetX(), unit:GetY()))) do
		if other:GetOwner() == unit:GetOwner() then
			if other:GetID() == unit:GetID() then
				isListed = true
			elseif GameInfo.Units[other:GetUnitType()].FormationClass == class then
				stacked = other
			end
		end
	end

	return isListed and stacked or nil
end

-- Returns why an order can't start. A unit that isn't awake takes a wake order,
-- when the game allows it. canEver is the game's loose check, which fails when
-- the unit could never do it, and for a stacked unit. hint, when given,
-- returns a reason that fits the unit's tile, or nil. The order files use this.
function SentientSystems_GetOrderFailure(unit, action, canEver, hint)
	local activity = GetActivityText(unit)

	if action == "wake" then
		return activity == nil and "The unit is already awake." or "The unit can't wake now."
	end

	if activity ~= nil then
		local reason = "The unit is " .. activity .. "."

		if UnitManager.CanStartCommand(unit, UnitCommandTypes.WAKE, false) then
			reason = reason .. " Wake it first."
		end

		return reason
	end

	local verb = VERBS[action] or action
	local hinted = canEver and hint and hint(unit)

	if hinted then
		return hinted
	end

	-- The game's checks fail for a stacked unit as if its kind could never
	-- take the order, so the tile goes before the reasons that blame the unit.
	local stacked = GetStackedUnit(unit)

	if stacked ~= nil then
		local other = GameInfo.Units[stacked:GetUnitType()].UnitType .. " " .. stacked:GetID()

		return "The unit shares its tile with your " .. other .. ", and two units of its class can't take orders"
			.. " on one tile. Move one of them to another tile first."
	end

	if not canEver then
		return "This kind of unit can't " .. verb .. "."
	end

	return "The unit can't " .. verb .. " now."
end

-- Requests a unit operation that takes no parameters, such as a stance, or
-- returns why it can't start. operationType is its GameInfo row. The panel
-- checks an operation loosely first and then for real, without targets. For an
-- order that depends on the tile, the loose check fails with the tile too, so
-- options.kind says whether the kind of unit could ever do it. options.hint is
-- the reason that fits the tile.
function SentientSystems_DoOperation(unit, action, operationType, options)
	local hash = GameInfo.UnitOperations[operationType].Hash
	local kind = options and options.kind
	local canEver

	if kind ~= nil then
		canEver = kind(GameInfo.Units[unit:GetUnitType()])
	else
		canEver = UnitManager.CanStartOperation(unit, hash, nil, true)
	end

	if not canEver or not UnitManager.CanStartOperation(unit, hash, nil, false, OperationResultsTypes.NO_TARGETS) then
		return SentientSystems_GetOrderFailure(unit, action, canEver, options and options.hint)
	end

	UnitManager.RequestOperation(unit, hash)

	return nil
end

-- The commands whose names differ from their action's, by action name.
local COMMAND_NAMES = { plunder = "PLUNDER_TRADE_ROUTE" }

-- Requests a unit command, or returns why it can't start. options.kind says
-- whether the kind of unit could ever do it, for a command whose loose check
-- fails with the tile too, as DoOperation does. options.hint is the reason
-- that fits the tile.
function SentientSystems_DoCommand(unit, action, options)
	local command = UnitCommandTypes[COMMAND_NAMES[action] or action:upper()]
	local kind = options and options.kind
	local canEver

	if kind ~= nil then
		canEver = kind(GameInfo.Units[unit:GetUnitType()])
	else
		canEver = UnitManager.CanStartCommand(unit, command, true)
	end

	if not canEver or not UnitManager.CanStartCommand(unit, command, false) then
		return SentientSystems_GetOrderFailure(unit, action, canEver, options and options.hint)
	end

	UnitManager.RequestCommand(unit, command)

	return nil
end

-- Returns the promotions the unit can pick now, each with its index and type.
local function GetPickablePromotions(unit)
	local canPromote, results = UnitManager.CanStartCommand(unit, UnitCommandTypes.PROMOTE, true, true)
	local promotions = {}

	if canPromote and results ~= nil and results[UnitCommandResults.PROMOTIONS] ~= nil then
		for _, index in ipairs(results[UnitCommandResults.PROMOTIONS]) do
			promotions[#promotions + 1] = { index = index, type = GameInfo.UnitPromotions[index].UnitPromotionType }
		end
	end

	return promotions
end

-- Requests the promotion of that type, or returns why the unit can't take it.
local function Promote(unit, promotionType)
	local types = {}

	for _, promotion in ipairs(GetPickablePromotions(unit)) do
		if promotion.type == promotionType then
			UnitManager.RequestCommand(unit, UnitCommandTypes.PROMOTE, { [UnitCommandTypes.PARAM_PROMOTION_TYPE] = promotion.index })

			return nil
		end

		types[#types + 1] = promotion.type
	end

	if #types == 0 then
		return "The unit has no promotion to pick."
	end

	return "The unit can't take " .. tostring(promotionType) .. ". It can take " .. table.concat(types, ", ") .. "."
end

for action, stance in pairs(STANCES) do
	SentientSystems_AddUnitAction(action, function(_, unit)
		return SentientSystems_DoOperation(unit, action, stance.operation, { hint = stance.hint, kind = stance.kind })
	end, stance.event)
end

-- Wakes the unit, or cancels its auto-explore or queued move, which wake can't
-- stop. The panel's cancel does both. A spy's cancel ends its mission, which
-- the spy tools own. See docs/findings/actions/unit-orders/auto-explore.md.
local function Wake(unit)
	local isSpy = GameInfo.Units[unit:GetUnitType()].Spy

	if not isSpy and not UnitManager.CanStartCommand(unit, UnitCommandTypes.WAKE, false)
		and UnitManager.CanStartCommand(unit, UnitCommandTypes.CANCEL, false) then
		UnitManager.RequestCommand(unit, UnitCommandTypes.CANCEL)

		return nil
	end

	return SentientSystems_DoCommand(unit, "wake")
end

SentientSystems_AddUnitAction("wake", function(_, unit)
	return Wake(unit)
end, ACTIVITY_CHANGED)

SentientSystems_AddUnitAction("delete", function(_, unit)
	return SentientSystems_DoCommand(unit, "delete")
end)

-- The trader ability of the economic golden age dedication, which makes its
-- route immune to plunder. See docs/findings/actions/trade.md.
local IMMUNITY = "ABILITY_ECONOMIC_GOLDEN_AGE_PLUNDER_IMMUNITY"

-- Returns whether the trader's route is immune to plunder. The UI's unit has
-- GetAbilities, the indexes of its active abilities, but no GetAbilityCount.
local function IsImmune(trader)
	for _, index in ipairs(trader:GetAbility():GetAbilities() or {}) do
		local row = GameInfo.UnitAbilities[index]

		if row ~= nil and row.UnitAbilityType == IMMUNITY then
			return true
		end
	end

	return false
end

-- Returns why the unit can't plunder on its tile, or nil when nothing here
-- explains it. The game gives no reasons for the check, and its text has two:
-- the trader's owner must be at war with the player, and the route can be
-- immune.
local function GetPlunderHint(unit)
	local playerID = unit:GetOwner()
	local hasTrader, hasImmune = false, false

	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	for _, other in ipairs(Units.GetUnitsInPlotLayerID(unit:GetX(), unit:GetY(), MapLayers.ANY)) do
		local ownerID = other:GetOwner()

		if ownerID ~= playerID and GameInfo.Units[other:GetUnitType()].MakeTradeRoute then
			if not Players[playerID]:GetDiplomacy():IsAtWarWith(ownerID) then
				hasTrader = true
			elseif IsImmune(other) then
				hasImmune = true
			else
				return nil
			end
		end
	end

	if hasImmune then
		return "The trade route on the tile is immune to plunder."
	end

	if hasTrader then
		return "No trader on the tile is of a player at war with you."
	end

	return "No trader of another player is on the tile."
end

-- Plunder is the command for an enemy trader on the unit's tile.
SentientSystems_AddUnitAction("plunder", function(_, unit)
	return SentientSystems_DoCommand(unit, "plunder", {
		kind = SentientSystems_CanPillage,
		hint = GetPlunderHint,
	})
end)

SentientSystems_AddUnitAction("promote", function(_, unit, _, _, type)
	return Promote(unit, type)
end)
