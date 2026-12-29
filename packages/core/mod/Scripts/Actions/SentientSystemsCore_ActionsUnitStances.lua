-- Stances and other untargeted orders: docs/design/core/mod/actions/units.md

-- Timing: docs/findings/actions/action-timing.md
local ACTIVITY_CHANGED = "UnitActivityChanged"

-- IsAtWarWith was true for the barbarians and the free cities.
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

local HOLDS = { "fortify", "sleep" }

local function AddHold(unit, reason)
	for _, hold in ipairs(HOLDS) do
		local hash = GameInfo.UnitOperations["UNITOPERATION_" .. hold:upper()].Hash

		if UnitManager.CanStartOperation(unit, hash, nil, false, OperationResultsTypes.NO_TARGETS) then
			return reason .. " It can " .. hold .. " instead."
		end
	end

	return reason
end

-- An enemy in sight refuses alert: docs/findings/actions/unit-orders/stances.md
local function GetAlertHint(unit)
	local enemy = FindEnemyInSight(unit)

	if enemy == nil then
		return nil
	end

	return AddHold(unit, "An enemy unit at (" .. enemy:GetX() .. ", " .. enemy:GetY() .. ") is in the unit's sight,"
		.. " so it can't go on alert.")
end

-- A woken unit keeps its fortify turns until it moves, refusing skip.
local function GetSkipHint(unit)
	if unit:GetFortifyTurns() <= 0 then
		return nil
	end

	return AddHold(unit, "The unit is awake but still fortified, and it can't skip until it moves.")
end

-- Skip's loose check fails for a fortified unit too.
local function CanAlwaysSkip()
	return true
end

-- UnitOperationTypes lacks sleep, skip, and heal, so read GameInfo.
local STANCES = {
	fortify = { operation = "UNITOPERATION_FORTIFY", event = ACTIVITY_CHANGED },
	sleep = { operation = "UNITOPERATION_SLEEP", event = ACTIVITY_CHANGED },
	skip = { operation = "UNITOPERATION_SKIP_TURN", hint = GetSkipHint, kind = CanAlwaysSkip },
	alert = { operation = "UNITOPERATION_ALERT", event = ACTIVITY_CHANGED, hint = GetAlertHint },
	heal = { operation = "UNITOPERATION_HEAL", event = ACTIVITY_CHANGED },
	explore = { operation = "UNITOPERATION_AUTOMATE_EXPLORE" },
}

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

local ACTIVITIES = {}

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

-- Only the main layer stacks: docs/findings/actions/stacked-units.md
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

-- canEver is the loose check, which also fails for a stacked unit.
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

	-- The checks blame the unit's kind when stacked, so the tile goes first.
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

-- A tile-bound loose check fails with the tile too, so kind says more.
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

	if options and options.needsSeat and SentientSystems_HoldRequest("UnitAction", unit:GetOwner(), unit:GetID(), action) then
		return nil, { held = true }
	end

	UnitManager.RequestOperation(unit, hash)

	return nil
end

local COMMAND_NAMES = { plunder = "PLUNDER_TRADE_ROUTE" }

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

-- Wake can't stop it: docs/findings/actions/unit-orders/auto-explore.md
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

-- Makes a route immune to plunder: docs/findings/actions/trade.md
local IMMUNITY = "ABILITY_ECONOMIC_GOLDEN_AGE_PLUNDER_IMMUNITY"

-- The UI's unit has GetAbilities but no GetAbilityCount.
local function IsImmune(trader)
	for _, index in ipairs(trader:GetAbility():GetAbilities() or {}) do
		local row = GameInfo.UnitAbilities[index]

		if row ~= nil and row.UnitAbilityType == IMMUNITY then
			return true
		end
	end

	return false
end

-- The game's check gives no reasons, so its text's two are checked.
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

SentientSystems_AddUnitAction("plunder", function(_, unit)
	return SentientSystems_DoCommand(unit, "plunder", {
		kind = SentientSystems_CanPillage,
		hint = GetPlunderHint,
	})
end)

SentientSystems_AddUnitAction("promote", function(_, unit, _, _, type)
	return Promote(unit, type)
end)
