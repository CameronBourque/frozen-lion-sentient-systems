-- Player, as TopPanel.lua: docs/findings/state/player.md

-- sign is -1 when the player gives them.
local function AddDealItems(list, deal, itemType, ownerID, otherID, sign, turn)
	for _, item in ipairs(deal:FindItemsByType(itemType, DealItemSubTypes.NONE, ownerID) or {}) do
		local duration = item:GetDuration()

		if duration ~= 0 then
			list[#list + 1] = { item = item, player = otherID, turnsLeft = duration - (turn - item:GetEnactedTurn()), amount = sign * item:GetAmount() }
		end
	end
end

-- As GetData in ReportScreen.lua.
function SentientSystems_GetDealItems(playerID, itemType)
	local list = {}
	local turn = Game.GetCurrentGameTurn()

	for _, other in ipairs(PlayerManager.GetAliveMajors()) do
		local otherID = other:GetID()

		if otherID ~= playerID then
			for _, deal in ipairs(DealManager.GetPlayerDeals(playerID, otherID) or {}) do
				AddDealItems(list, deal, itemType, playerID, otherID, -1, turn)
				AddDealItems(list, deal, itemType, otherID, otherID, 1, turn)
			end
		end
	end

	return list
end

SentientSystems_Include("SentientSystemsCore_StatePlayerIncome")
SentientSystems_Include("SentientSystemsCore_StatePlayerEra")
SentientSystems_Include("SentientSystemsCore_StatePlayerResources")

-- As RefreshYields in TopPanel.lua.
local function GetGold(player)
	local treasury = player:GetTreasury()

	return {
		balance = math.floor(treasury:GetGoldBalance()),
		perTurn = SentientSystems_RoundDown(treasury:GetGoldYield() - treasury:GetTotalMaintenance(), 1),
	}
end

-- As RefreshYields in TopPanel.lua.
local function GetFaith(player)
	local religion = player:GetReligion()

	return { balance = SentientSystems_Round(religion:GetFaithBalance(), 1), perTurn = SentientSystems_RoundDown(religion:GetFaithYield(), 1) }
end

-- Favor needs Gathering Storm, whose players have GetFavorPerTurn.
function SentientSystems_GetPlayerState(player)
	local trade = player:GetTrade()
	local capacity = trade:GetOutgoingRouteCapacity()
	local state = {
		gold = GetGold(player),
		faith = GetFaith(player),
		science = SentientSystems_RoundDown(player:GetTechs():GetScienceYield(), 1),
		culture = SentientSystems_RoundDown(player:GetCulture():GetCultureYield(), 1),
		tourism = SentientSystems_Round(player:GetStats():GetTourism(), 1),
		income = SentientSystems_GetIncomeState(player),
		resources = SentientSystems_GetResourcesState(player),
		era = SentientSystems_GetEraState(player),
		wmds = SentientSystems_GetWmdStockpile(player),
	}

	if capacity > 0 then
		state.tradeRoutes = { active = trade:GetNumOutgoingRoutes(), capacity = capacity }
	end

	if player.GetFavorPerTurn ~= nil then
		state.favor = { balance = player:GetFavor(), perTurn = SentientSystems_RoundDown(player:GetFavorPerTurn(), 1) }
	end

	return state
end
