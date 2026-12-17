-- Empire metrics: docs/design/evaluation/metrics-line.md

SentientSystems_Include("SentientSystemsCore_Math")
SentientSystems_Include("SentientSystemsCore_Research")

local function CountResearched(player, kind)
	local store = kind.store(player)
	local count = 0

	for row in kind.rows() do
		if kind.has(store, row.Index) then
			count = count + 1
		end
	end

	return count
end

local function GetTotalPopulation(player)
	local total = 0

	for _, city in player:GetCities():Members() do
		total = total + city:GetPopulation()
	end

	return total
end

-- As UpdateStatValues in DiplomacyRibbon.lua.
function SentientSystems_GetEmpireMetrics(player)
	return {
		military = SentientSystems_Round(player:GetStats():GetMilitaryStrengthWithoutTreasury()),
		cities = player:GetCities():GetCount(),
		population = GetTotalPopulation(player),
		techs = CountResearched(player, SENTIENTSYSTEMS_RESEARCH_KINDS.tech),
		civics = CountResearched(player, SENTIENTSYSTEMS_RESEARCH_KINDS.civic),
	}
end
