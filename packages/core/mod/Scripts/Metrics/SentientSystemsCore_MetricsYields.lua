-- The yield metrics: a player's yields per turn, as the top bar and the
-- Reports screen show them. Shape: bridge/src/metrics/yields.ts.

SentientSystems_Include("SentientSystemsCore_Math")

-- Returns the sum of a yield over the player's cities, each rounded down to a
-- tenth as the city table of the Reports screen shows it. The sum is rounded
-- to a tenth only to drop the error of adding tenths as doubles.
local function GetCityYieldSum(player, yieldType)
	local total = 0

	for _, city in player:GetCities():Members() do
		total = total + SentientSystems_RoundDown(city:GetYield(yieldType), 1)
	end

	return SentientSystems_Round(total, 1)
end

-- Returns the player's gold: the balance, rounded down as the top bar shows
-- it, the income before upkeep, and the income less upkeep. See RefreshYields
-- in TopPanel.lua.
local function GetGoldMetrics(player)
	local treasury = player:GetTreasury()
	local gross = treasury:GetGoldYield()

	return {
		balance = math.floor(treasury:GetGoldBalance()),
		gross = SentientSystems_RoundDown(gross, 1),
		net = SentientSystems_RoundDown(gross - treasury:GetTotalMaintenance(), 1),
	}
end

-- Returns the player's yields, each rounded down to a tenth as the top bar
-- shows it. Favor is left out without Gathering Storm, whose players have no
-- GetFavorPerTurn.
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
