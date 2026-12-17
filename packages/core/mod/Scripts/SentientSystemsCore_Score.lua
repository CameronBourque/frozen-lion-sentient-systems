-- Scoring, as ViewScore in WorldRankings.lua: docs/findings/state/scoreboard.md

-- The tab's details list only the categories with a multiplier.
function SentientSystems_GetScoredCategories()
	local rows = {}

	for row in GameInfo.ScoringCategories() do
		if row.Multiplier > 0 then
			rows[#rows + 1] = row
		end
	end

	return rows
end
