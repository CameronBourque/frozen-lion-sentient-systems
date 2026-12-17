-- Victories, as World Rankings: docs/findings/state/victories/README.md

-- The tabs show who a player is only then.
function SentientSystems_IsKnownPlayer(player, id)
	return id == player:GetID() or player:GetDiplomacy():HasMet(id)
end

SentientSystems_Include("SentientSystemsCore_StateVictoriesScience")
SentientSystems_Include("SentientSystemsCore_StateVictoriesCulture")
SentientSystems_Include("SentientSystemsCore_StateVictoriesDomination")
SentientSystems_Include("SentientSystemsCore_StateVictoriesReligion")

-- values returns the tooltip's two tie-breaking numbers.
local VICTORIES = {
	{
		key = "science",
		type = "VICTORY_TECHNOLOGY",
		details = function(player, other, met)
			return met and SentientSystems_GetScienceDetails(player, other) or {}
		end,
		values = function(other)
			return other:GetStats():GetNumTechsResearched(), other:GetTechs():GetScienceYield(), "techs", "sciencePerTurn"
		end,
	},
	{
		key = "culture",
		type = "VICTORY_CULTURE",
		details = SentientSystems_GetCultureDetails,
		values = function(other)
			return other:GetStats():GetTourism(), other:GetCulture():GetCultureYield(), "tourismPerTurn", "culturePerTurn"
		end,
	},
	{
		key = "domination",
		type = "VICTORY_CONQUEST",
		details = SentientSystems_GetDominationDetails,
		values = function(other)
			local strength = other:GetStats():GetMilitaryStrengthWithoutTreasury()

			return strength, strength, "military", nil
		end,
	},
	{
		key = "religion",
		type = "VICTORY_RELIGIOUS",
		details = SentientSystems_GetReligionDetails,
		values = function(other)
			return other:GetStats():GetNumCitiesFollowingReligion(), other:GetReligion():GetFaithYield(), "cities", "faithPerTurn"
		end,
	},
	{
		key = "diplomatic",
		type = "VICTORY_DIPLOMATIC",
		expansion2 = true,
		details = function(_, other)
			local stats = other:GetStats()
			local lines = SentientSystems_GetTooltipLines(stats:GetDiplomaticVictoryPointsTooltip())

			return {
				points = stats:GetDiplomaticVictoryPoints(),
				required = GlobalParameters.DIPLOMATIC_VICTORY_POINTS_REQUIRED,
				breakdown = #lines > 0 and lines or nil,
			}
		end,
		values = function(other)
			local points = other:GetStats():GetDiplomaticVictoryPoints()

			return points, points, nil, nil
		end,
	},
}

-- An unmet player has unmet, no ID, and only the keys its tab shows.
local function GetRanked(player, other, victory)
	local id = other:GetID()
	local met = SentientSystems_IsKnownPlayer(player, id)
	local first, second, firstKey, secondKey = victory.values(other)
	local ranked = {
		id = id,
		progress = Game.GetVictoryProgressForTeam(victory.type, other:GetTeam()),
		first = first,
		second = second,
		score = other:GetScore(),
		entry = { unmet = true },
	}

	if met then
		ranked.entry = { player = id, progress = SentientSystems_Round(ranked.progress, 3) }

		if firstKey ~= nil then
			ranked.entry[firstKey] = SentientSystems_Round(first, 1)
		end

		if secondKey ~= nil then
			ranked.entry[secondKey] = SentientSystems_Round(second, 1)
		end
	end

	if victory.details ~= nil then
		for key, value in pairs(victory.details(player, other, met)) do
			ranked.entry[key] = value
		end
	end

	return ranked
end

-- As PopulateOverallInstance sorts the teams.
local function GetRanking(player, victory)
	local ranking = {}

	for _, other in ipairs(PlayerManager.GetAliveMajors()) do
		if Game.GetVictoryProgressForTeam(victory.type, other:GetTeam()) ~= nil then
			ranking[#ranking + 1] = GetRanked(player, other, victory)
		end
	end

	table.sort(ranking, function(a, b)
		for _, field in ipairs({ "progress", "first", "second", "score" }) do
			if a[field] ~= b[field] then
				return a[field] > b[field]
			end
		end

		return a.id < b.id
	end)

	local entries = {}

	for i, ranked in ipairs(ranking) do
		entries[i] = ranked.entry
	end

	return entries
end

-- Nil for none, as JSON would write an empty table as a list.
function SentientSystems_GetVictoryState(player)
	local victories = nil

	for _, victory in ipairs(VICTORIES) do
		if Game.IsVictoryEnabled(victory.type) and (not victory.expansion2 or SentientSystems_HasExpansion2()) then
			local ranking = GetRanking(player, victory)

			if #ranking > 0 then
				victories = victories or {}
				victories[victory.key] = ranking
			end
		end
	end

	return victories
end
