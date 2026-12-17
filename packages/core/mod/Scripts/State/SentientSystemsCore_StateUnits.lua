-- Units: docs/findings/state/unit-details.md

-- Off-map units: docs/findings/game-api.md
local OFF_MAP = -9999

-- As the unit panel and city banner show health.
function SentientSystems_GetHealth(maxDamage, damage)
	return { value = maxDamage - damage, max = maxDamage }
end

-- UnitFlagManager.lua skips a unit that is dead or about to die.
function SentientSystems_IsUnitOnMap(unit)
	return unit:GetX() ~= OFF_MAP and not unit:IsDead() and not unit:IsDelayedDeath()
end

local function PromotionTypes(indexes)
	local types = {}

	for _, index in ipairs(indexes) do
		types[#types + 1] = GameInfo.UnitPromotions[index].UnitPromotionType
	end

	return types
end

-- As UnitPanel.lua's PROMOTE check and UnitCommandResults.PROMOTIONS.
local function GetAvailablePromotions(unit)
	local canPromote, results = UnitManager.CanStartCommand(unit, UnitCommandTypes.PROMOTE, true, true)

	if not canPromote or results == nil or results[UnitCommandResults.PROMOTIONS] == nil then
		return {}
	end

	return PromotionTypes(results[UnitCommandResults.PROMOTIONS])
end

-- A unit with no experience gets none of them.
local function AddPromotions(unit, state)
	local experience = unit:GetExperience()

	if experience == nil then
		return
	end

	state.experience = { points = experience:GetExperiencePoints(), nextLevel = experience:GetExperienceForNextLevel() }
	state.promotions = PromotionTypes(experience:GetPromotions())
	state.availablePromotions = GetAvailablePromotions(unit)
end

-- As AddUnitToUnitList in UnitPanel.lua.
local ACTIVITIES = {
	{ type = "ACTIVITY_AWAKE", name = "awake" },
	{ type = "ACTIVITY_SLEEP", name = "sleep" },
	{ type = "ACTIVITY_HOLD", name = "skip" },
	{ type = "ACTIVITY_SENTRY", name = "sentry" },
	{ type = "ACTIVITY_HEAL", name = "heal" },
	{ type = "ACTIVITY_INTERCEPT", name = "intercept" },
	{ type = "ACTIVITY_OPERATION", name = "operation" },
}

local function GetUnitActivity(unit)
	local activity = UnitManager.GetActivityType(unit)

	for _, row in ipairs(ACTIVITIES) do
		if activity == ActivityTypes[row.type] then
			return row.name, activity
		end
	end

	return nil, activity
end

-- A civilian reports one attack left too.
local function CanAttack(unit)
	return unit:GetCombat() > 0 or unit:GetRangedCombat() > 0 or unit:GetBombardCombat() > 0
end

-- Fortified when not awake with fortify turns, as the unit list marks.
local function AddActivity(unit, state)
	local name, activity = GetUnitActivity(unit)

	state.activity = name

	if activity ~= ActivityTypes.ACTIVITY_AWAKE and unit:GetFortifyTurns() > 0 then
		state.fortified = true
	end

	if CanAttack(unit) then
		state.attacksLeft = unit:GetAttacksRemaining()
	end

	if unit:GetBuildCharges() > 0 then
		state.buildCharges = unit:GetBuildCharges()
	end

	local formation = unit:GetMilitaryFormation()

	if formation == MilitaryFormationTypes.CORPS_MILITARY_FORMATION then
		state.formation = "corps"
	elseif formation == MilitaryFormationTypes.ARMY_MILITARY_FORMATION then
		state.formation = "army"
	end
end

-- As UpdateReligion in UnitFlagManager.lua.
function SentientSystems_GetUnitReligion(unit)
	local religion = unit:GetReligionType()

	if religion > 0 and unit:GetReligiousStrength() > 0 then
		return GameInfo.Religions[religion].ReligionType
	end

	return nil
end

-- Nil at 0, as UnitPanel.lua shows it only above 0.
function SentientSystems_GetReligiousStrength(unit)
	local strength = unit:GetReligiousStrength()

	return strength > 0 and strength or nil
end

-- The panel shows a charge only above 0.
local function AddReligion(unit, state)
	state.religion = SentientSystems_GetUnitReligion(unit)
	state.religiousStrength = SentientSystems_GetReligiousStrength(unit)

	if unit:GetSpreadCharges() > 0 then
		state.spreadCharges = unit:GetSpreadCharges()
	end

	if unit:GetReligiousHealCharges() > 0 then
		state.healCharges = unit:GetReligiousHealCharges()
	end
end

-- A non-great-person's class is one GameInfo doesn't know.
local function AddGreatPerson(unit, state)
	local person = unit:GetGreatPerson()

	if person == nil or GameInfo.GreatPersonClasses[person:GetClass()] == nil then
		return
	end

	local individual = GameInfo.GreatPersonIndividuals[person:GetIndividual()]

	state.greatPerson = {
		class = GameInfo.GreatPersonClasses[person:GetClass()].GreatPersonClassType,
		individual = individual and individual.GreatPersonIndividualType,
		charges = person:GetActionCharges(),
	}
end

local function AddDestination(unit, state)
	local destination = UnitManager.GetQueuedDestination(unit)

	if destination ~= nil and destination >= 0 then
		local plot = Map.GetPlotByIndex(destination)

		state.destination = { x = plot:GetX(), y = plot:GetY() }
	end
end

-- An action's changes use it too.
function SentientSystems_GetUnitState(unit)
	local state = {
		id = unit:GetID(),
		type = GameInfo.Units[unit:GetType()].UnitType,
		x = unit:GetX(),
		y = unit:GetY(),
		moves = { left = unit:GetMovesRemaining(), max = unit:GetMaxMoves() },
		health = SentientSystems_GetHealth(unit:GetMaxDamage(), unit:GetDamage()),
	}

	AddActivity(unit, state)
	AddDestination(unit, state)
	AddReligion(unit, state)
	AddGreatPerson(unit, state)
	AddPromotions(unit, state)

	return state
end

function SentientSystems_GetUnitStates(player)
	local units = {}

	for _, unit in player:GetUnits():Members() do
		if SentientSystems_IsUnitOnMap(unit) then
			units[#units + 1] = SentientSystems_GetUnitState(unit)
		end
	end

	return units
end
