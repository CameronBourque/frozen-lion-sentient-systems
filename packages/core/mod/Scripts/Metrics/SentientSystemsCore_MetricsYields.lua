-- The yield metrics: a player's yields per turn, as the top bar and the
-- Reports screen show them. Shape: bridge/src/metrics/yields.ts.

SentientSystems_Include("SentientSystemsCore_Math")

-- Returns the sum of a yield over the player's cities, as the city table of
-- the Reports screen adds it up.
local function GetCityYieldSum(player, yieldType)
	local total = 0

	for _, city in player:GetCities():Members() do
		total = total + city:GetYield(yieldType)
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
		gross = SentientSystems_Round(gross, 1),
		net = SentientSystems_Round(gross - treasury:GetTotalMaintenance(), 1),
	}
end

-- Returns the player's yields. Favor is left out without Gathering Storm,
-- whose players have no GetFavorPerTurn.
function SentientSystems_GetYieldMetrics(player)
	local yields = {
		science = SentientSystems_Round(player:GetTechs():GetScienceYield(), 1),
		culture = SentientSystems_Round(player:GetCulture():GetCultureYield(), 1),
		faith = SentientSystems_Round(player:GetReligion():GetFaithYield(), 1),
		gold = GetGoldMetrics(player),
		production = GetCityYieldSum(player, YieldTypes.PRODUCTION),
		food = GetCityYieldSum(player, YieldTypes.FOOD),
	}

	if player.GetFavorPerTurn ~= nil then
		yields.favor = { balance = player:GetFavor(), perTurn = SentientSystems_Round(player:GetFavorPerTurn(), 1) }
	end

	return yields
end
