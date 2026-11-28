-- Which scoring categories add to a player's score, for the scoreboard and the
-- metrics. Follows ViewScore in WorldRankings.lua.

-- Returns the rows of GameInfo.ScoringCategories that add to a score, in the
-- game's order. The tab's details list only the categories with a multiplier.
function SentientSystems_GetScoredCategories()
	local rows = {}

	for row in GameInfo.ScoringCategories() do
		if row.Multiplier > 0 then
			rows[#rows + 1] = row
		end
	end

	return rows
end
