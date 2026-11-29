-- The victory metrics: a player's progress toward each victory, with each
-- count beside the number the victory needs. Shape:
-- bridge/src/metrics/victories.ts.

SentientSystems_Include("SentientSystemsCore_Math")
SentientSystems_Include("SentientSystemsCore_Victories")

-- Returns whether a player holds the original capital of a major player.
local function HoldsCapitalOf(holders, holderID, ownerID)
	for _, owner in ipairs(holders[holderID] or {}) do
		if owner == ownerID then
			return true
		end
	end

	return false
end

-- Returns the original capitals that a player holds and the ones the other
-- players hold, of major players other than the player.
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

-- Returns the domination metrics. The victory comes when no other major player
-- holds their own original capital, so rivalsHoldingCapital counts down to 0,
-- while a capital that a third player holds counts in neither capital count.
local function GetDominationMetrics(player, holders)
	local id = player:GetID()
	local captured, total = CountOtherCapitals(holders, id)
	local rivals = 0

	for _, rival in ipairs(PlayerManager.GetAliveMajors()) do
		local rivalID = rival:GetID()

		if rivalID ~= id and HoldsCapitalOf(holders, rivalID, rivalID) then
			rivals = rivals + 1
		end
	end

	return {
		capitals = { captured = captured, needed = total },
		rivalsHoldingCapital = rivals,
		hasOriginalCapital = HoldsCapitalOf(holders, id, id),
	}
end

-- Returns the science metrics: the stages done out of all of them, and with
-- Gathering Storm, the light years out of the player's own total.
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

-- Returns the culture metrics. The visiting tourists win once they reach the
-- number needed, and the domestic tourists raise every rival's number.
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

-- Returns the religion metrics: the living major players that follow the
-- player's religion out of all of them, 0 for a player with no religion.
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

-- The victories, in the Overall tab's order, with the keys that each adds to
-- the player's progress.
local VICTORY_METRICS = {
	{ key = "science", type = "VICTORY_TECHNOLOGY", metrics = GetScienceMetrics },
	{ key = "culture", type = "VICTORY_CULTURE", metrics = GetCultureMetrics },
	{ key = "domination", type = "VICTORY_CONQUEST", metrics = GetDominationMetrics },
	{ key = "religion", type = "VICTORY_RELIGIOUS", metrics = GetReligionMetrics },
	{ key = "diplomatic", type = "VICTORY_DIPLOMATIC", expansion2 = true, metrics = GetDiplomaticMetrics },
}

-- Returns, by the ID of each living player, the major players whose original
-- capitals they hold. SentientSystems_GetMetrics reads it once for every
-- player's domination metrics.
function SentientSystems_GetCapitalHolders()
	local holders = {}

	for _, player in ipairs(PlayerManager.GetAlive()) do
		holders[player:GetID()] = SentientSystems_GetHeldCapitalOwners(player)
	end

	return holders
end

-- Returns the player's metrics for each victory that is on and that they can
-- win, as the victories section of the state lists them, or nil when there is
-- none, as the JSON would write an empty table as a list. The progress is
-- rounded to a thousandth, as the game's float carries noise.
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
