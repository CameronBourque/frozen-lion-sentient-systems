-- The metrics: numbers about every major player, met or not, for the game
-- review. The agent never reads them. Shape: bridge/src/metrics/metrics.ts.

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")
SentientSystems_Include("SentientSystemsCore_Score")
SentientSystems_Include("SentientSystemsCore_MetricsYields")
SentientSystems_Include("SentientSystemsCore_MetricsEmpire")
SentientSystems_Include("SentientSystemsCore_MetricsEra")
SentientSystems_Include("SentientSystemsCore_MetricsVictories")

-- Returns a player's points in each scoring category that adds to the score,
-- by the category's type.
local function GetCategoryScores(player)
	local scores = {}

	for _, row in ipairs(SentientSystems_GetScoredCategories()) do
		scores[row.CategoryType] = player:GetCategoryScore(row.Index)
	end

	return scores
end

-- Returns the metrics of each living major player as JSON, in ID order. The
-- bridge reads it through the stash, as
-- SentientSystems_Stash(SentientSystems_GetMetrics()).
function SentientSystems_GetMetrics()
	local players = {}
	local holders = SentientSystems_GetCapitalHolders()

	for _, player in ipairs(PlayerManager.GetAliveMajors()) do
		players[#players + 1] = {
			player = player:GetID(),
			score = player:GetScore(),
			categories = GetCategoryScores(player),
			yields = SentientSystems_GetYieldMetrics(player),
			empire = SentientSystems_GetEmpireMetrics(player),
			era = SentientSystems_GetEraMetrics(player),
			victories = SentientSystems_GetVictoryMetrics(player, holders),
		}
	end

	table.sort(players, function(a, b)
		return a.player < b.player
	end)

	return SentientSystems_EncodeJson({ players = players })
end
