-- Metrics: docs/design/evaluation/metrics-line.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")
SentientSystems_Include("SentientSystemsCore_Score")
SentientSystems_Include("SentientSystemsCore_MetricsYields")
SentientSystems_Include("SentientSystemsCore_MetricsEmpire")
SentientSystems_Include("SentientSystemsCore_MetricsEra")
SentientSystems_Include("SentientSystemsCore_MetricsVictories")

local function GetCategoryScores(player)
	local scores = {}

	for _, row in ipairs(SentientSystems_GetScoredCategories()) do
		scores[row.CategoryType] = player:GetCategoryScore(row.Index)
	end

	return scores
end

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

	return SentientSystems_EncodeJson({
		checkpoint = ExposedMembers.SentientSystems.getCheckpoint(),
		players = players,
	})
end
