-- Yield metrics: docs/design/evaluation/metrics-line.md

SentientSystems_Include("SentientSystemsCore_Math")

-- Rounded to a tenth to drop the error of adding tenths as doubles.
local function GetCityYieldSum(player, yieldType)
	local total = 0

	for _, city in player:GetCities():Members() do
		total = total + SentientSystems_RoundDown(city:GetYield(yieldType), 1)
	end

	return SentientSystems_Round(total, 1)
end

-- As RefreshYields in TopPanel.lua.
local function GetGoldMetrics(player)
	local treasury = player:GetTreasury()
	local gross = treasury:GetGoldYield()

	return {
		balance = math.floor(treasury:GetGoldBalance()),
		gross = SentientSystems_RoundDown(gross, 1),
		net = SentientSystems_RoundDown(gross - treasury:GetTotalMaintenance(), 1),
	}
end

-- Favor needs Gathering Storm, whose players have GetFavorPerTurn.
function SentientSystems_GetYieldMetrics(player)
	local yields = {
		science = SentientSystems_RoundDown(player:GetTechs():GetScienceYield(), 1),
		culture = SentientSystems_RoundDown(player:GetCulture():GetCultureYield(), 1),
		faith = SentientSystems_RoundDown(player:GetReligion():GetFaithYield(), 1),
		gold = GetGoldMetrics(player),
		production = GetCityYieldSum(player, YieldTypes.PRODUCTION),
		food = GetCityYieldSum(player, YieldTypes.FOOD),
	}

	if player.GetFavorPerTurn ~= nil then
		yields.favor = { balance = player:GetFavor(), perTurn = SentientSystems_RoundDown(player:GetFavorPerTurn(), 1) }
	end

	return yields
end
