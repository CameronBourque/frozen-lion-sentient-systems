-- Victory metrics: docs/design/evaluation/metrics-line.md

SentientSystems_Include("SentientSystemsCore_Math")
SentientSystems_Include("SentientSystemsCore_Victories")

local function HoldsCapitalOf(holders, holderID, ownerID)
	for _, owner in ipairs(holders[holderID] or {}) do
		if owner == ownerID then
			return true
		end
	end

	return false
end

local function CountOtherCapitals(holders, id)
	local held, total = 0, 0

	for holderID, owners in pairs(holders) do
		for _, owner in ipairs(owners) do
			if owner ~= id then
				total = total + 1
				held = held + (holderID == id and 1 or 0)
			end
		end
	end

	return held, total
end

-- Captured capitals count up to the number needed.
local function GetDominationMetrics(player, holders)
	local id = player:GetID()
	local captured, total = CountOtherCapitals(holders, id)

	return {
		capitals = { captured = captured, needed = total },
		hasOriginalCapital = HoldsCapitalOf(holders, id, id),
	}
end

local function GetScienceMetrics(player)
	local stages = SentientSystems_GetScienceStageProjects()
	local done = 0

	for i, projects in ipairs(stages) do
		local progress, total = SentientSystems_GetScienceStageProgress(player, projects, i > 2)

		if SentientSystems_IsScienceStageDone(progress, total) then
			done = done + 1
		end
	end

	local metrics = { stages = { done = done, needed = #stages } }

	if SentientSystems_HasExpansion2() then
		local stats = player:GetStats()

		metrics.lightYears = {
			current = SentientSystems_Round(stats:GetScienceVictoryPoints(), 1),
			needed = stats:GetScienceVictoryPointsTotalNeeded(),
		}
	end

	return metrics
end

-- Domestic tourists raise every rival's number needed.
local function GetCultureMetrics(player)
	local culture = player:GetCulture()

	return {
		tourists = {
			visiting = culture:GetTouristsTo(),
			needed = SentientSystems_GetRequiredTourists(player),
			domestic = culture:GetStaycationers(),
		},
	}
end

local function GetReligionMetrics(player)
	local religion = player:GetReligion():GetReligionTypeCreated()
	local converted = religion == -1 and 0 or #SentientSystems_GetConvertedCivs(religion)

	return { civs = { converted = converted, needed = #PlayerManager.GetAliveMajors() } }
end

local function GetDiplomaticMetrics(player)
	return {
		points = {
			current = player:GetStats():GetDiplomaticVictoryPoints(),
			needed = GlobalParameters.DIPLOMATIC_VICTORY_POINTS_REQUIRED,
		},
	}
end

local VICTORY_METRICS = {
	{ key = "science", type = "VICTORY_TECHNOLOGY", metrics = GetScienceMetrics },
	{ key = "culture", type = "VICTORY_CULTURE", metrics = GetCultureMetrics },
	{ key = "domination", type = "VICTORY_CONQUEST", metrics = GetDominationMetrics },
	{ key = "religion", type = "VICTORY_RELIGIOUS", metrics = GetReligionMetrics },
	{ key = "diplomatic", type = "VICTORY_DIPLOMATIC", expansion2 = true, metrics = GetDiplomaticMetrics },
}

-- Read once for every player's domination metrics.
function SentientSystems_GetCapitalHolders()
	local holders = {}

	for _, player in ipairs(PlayerManager.GetAlive()) do
		holders[player:GetID()] = SentientSystems_GetHeldCapitalOwners(player)
	end

	return holders
end

-- Rounded to a thousandth, as the game's float carries noise.
function SentientSystems_GetVictoryMetrics(player, holders)
	local victories = nil

	for _, victory in ipairs(VICTORY_METRICS) do
		local on = Game.IsVictoryEnabled(victory.type) and (not victory.expansion2 or SentientSystems_HasExpansion2())
		local progress = on and Game.GetVictoryProgressForTeam(victory.type, player:GetTeam()) or nil

		if progress ~= nil then
			local metrics = victory.metrics(player, holders)

			metrics.progress = SentientSystems_Round(progress, 3)
			victories = victories or {}
			victories[victory.key] = metrics
		end
	end

	return victories
end
