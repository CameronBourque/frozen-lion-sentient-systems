-- Blockers: docs/findings/state/end-turn-blockers.md

SentientSystems_Include("SentientSystemsCore_Held")

-- Unit blockers and values no UI file names get no choice.
local CHOICES = {
	ENDTURN_BLOCKING_PRODUCTION = "production",
	ENDTURN_BLOCKING_RESEARCH = "techs",
	ENDTURN_BLOCKING_CIVIC = "civics",
	ENDTURN_BLOCKING_FILL_CIVIC_SLOT = "policies",
	ENDTURN_BLOCKING_CONSIDER_GOVERNMENT_CHANGE = "governments",
	ENDTURN_BLOCKING_PANTHEON = "pantheon",
	ENDTURN_BLOCKING_RELIGION = "religion",
	ENDTURN_BLOCKING_BELIEF = "religion",
	ENDTURN_BLOCKING_GIVE_INFLUENCE_TOKEN = "envoys",
	ENDTURN_BLOCKING_CLAIM_GREAT_PERSON = "greatPeople",
	ENDTURN_BLOCKING_CONSIDER_RAZE_CITY = "cityFates",
	ENDTURN_BLOCKING_CONSIDER_DISLOYAL_CITY = "cityFates",
	ENDTURN_BLOCKING_SPY_CHOOSE_ESCAPE_ROUTE = "spies",
	ENDTURN_BLOCKING_SPY_CHOOSE_DRAGNET_PRIORITY = "spies",
	ENDTURN_BLOCKING_ARTIFACT = "artifacts",
	ENDTURN_BLOCKING_GOVERNOR_APPOINTMENT = "governors",
	ENDTURN_BLOCKING_GOVERNOR_OPPORTUNITY = "governors",
	ENDTURN_BLOCKING_GOVERNOR_PROMOTION = "governors",
	ENDTURN_BLOCKING_GOVERNOR_IDLE = "governors",
	ENDTURN_BLOCKING_COMMEMORATION_AVAILABLE = "dedications",
	ENDTURN_BLOCKING_EMERGENCY_NEEDS_ATTENTION = "emergencies",
	ENDTURN_BLOCKING_WORLD_CONGRESS_LOOK = "worldCongress",
	ENDTURN_BLOCKING_WORLD_CONGRESS_SESSION = "worldCongress",
}

-- The values are hashes, so search EndTurnBlockingTypes for the name.
local function BlockerName(value)
	for name, candidate in pairs(EndTurnBlockingTypes) do
		if candidate == value then
			return name
		end
	end

	return tostring(value)
end

-- The game lists a blocker once per notification, so it can repeat.
local function GetBlockerList(playerID)
	local list, seen = {}, {}

	for _, value in ipairs(NotificationManager.GetAllEndTurnBlocking(playerID) or {}) do
		if not seen[value] then
			local name = BlockerName(value)

			seen[value] = true
			list[#list + 1] = { type = name, choice = CHOICES[name] }
		end
	end

	return list
end

-- The band keeps its moves until its concert goes out.
local function HasHeldConcert(player, unit)
	return SentientSystems_IsRequestHeld("UnitAction", player:GetID(), unit:GetID(), "concert")
end

-- The game updates unit blockers only on its own events, so read units.
local function GetUnitsNeedingOrders(player)
	local ids = {}

	for _, unit in player:GetUnits():Members() do
		if unit:IsReadyToSelect() and not HasHeldConcert(player, unit) then
			ids[#ids + 1] = unit:GetID()
		end
	end

	return ids
end

function SentientSystems_GetBlockerState(playerID)
	return {
		list = GetBlockerList(playerID),
		units = GetUnitsNeedingOrders(Players[playerID]),
	}
end
