-- Trade routes, as TradeRouteChooser.lua: docs/findings/choices/trade-routes.md

SentientSystems_Include("SentientSystemsCore_Math")

-- As GetIdleTradeUnits in TradeSupport.lua.
function SentientSystems_GetBusyTraders(player)
	local busy = {}

	for _, city in player:GetCities():Members() do
		for _, route in ipairs(city:GetTrade():GetOutgoingRoutes()) do
			busy[route.TraderUnitID] = true
		end
	end

	return busy
end

-- As GetYieldsForRoute and GetReligiousPressureForCity.
function SentientSystems_GetRouteEnd(originCity, destinationCity, side)
	local tradeManager = Game.GetTradeManager()
	local originOwner, originID = originCity:GetOwner(), originCity:GetID()
	local destinationOwner, destinationID = destinationCity:GetOwner(), destinationCity:GetID()
	local route = tradeManager["Calculate" .. side .. "YieldsFromPotentialRoute"](tradeManager, originOwner, originID, destinationOwner, destinationID)
	local path = tradeManager["Calculate" .. side .. "YieldsFromPath"](tradeManager, originOwner, originID, destinationOwner, destinationID)
	local modifiers = tradeManager["Calculate" .. side .. "YieldsFromModifiers"](tradeManager, originOwner, originID, destinationOwner, destinationID)
	local owner = side == "Origin" and originOwner or destinationOwner
	local yields = {}
	local pathBonus = false

	for i = 1, #route do
		local info = GameInfo.Yields[i - 1]

		if info ~= nil then
			local total = route[i] + path[i] + modifiers[i]

			-- Only a route between two players is international.
			if originOwner ~= destinationOwner then
				total = total * Players[owner]:GetTrade():GetInternationalYieldModifier(i - 1)
			end

			if total ~= 0 then
				yields[#yields + 1] = { type = info.YieldType, amount = SentientSystems_Round(total, 1) }
			end

			pathBonus = pathBonus or path[i] > 0
		end
	end

	local religion = originCity:GetReligion():GetMajorityReligion()
	local pressure = nil

	if religion > 0 then
		local amount = tradeManager["Calculate" .. side .. "ReligiousPressureFromPotentialRoute"](tradeManager, originOwner, originID, destinationOwner, destinationID, religion)

		if amount > 0 then
			pressure = { religion = GameInfo.Religions[religion].ReligionType, amount = amount }
		end
	end

	return { yields = yields, pressure = pressure }, pathBonus
end

-- As AddCityToDestinationStack in TradeRouteChooser.lua.
local function GetQuest(playerID, city)
	local quest = GameInfo.Quests["QUEST_SEND_TRADE_ROUTE"]
	local manager = Game.GetQuestsManager()

	if quest ~= nil and manager ~= nil and manager:HasActiveQuestFromPlayer(playerID, city:GetOwner(), quest.Index) then
		return manager:GetActiveQuestName(playerID, city:GetOwner(), quest.Index)
	end

	return nil
end

-- As RefreshChooserPanel.
local function GetRouteDestination(player, originCity, city)
	local path = Game.GetTradeManager():GetTradeRoutePath(originCity:GetOwner(), originCity:GetID(), city:GetOwner(), city:GetID())

	if path == nil or #path == 0 then
		return nil
	end

	local origin, pathBonus = SentientSystems_GetRouteEnd(originCity, city, "Origin")

	return {
		owner = city:GetOwner(),
		id = city:GetID(),
		name = Locale.Lookup(city:GetName()),
		distance = Map.GetPlotDistance(originCity:GetX(), originCity:GetY(), city:GetX(), city:GetY()),
		tradingPost = city:GetTrade():HasActiveTradingPost(originCity:GetOwner()),
		pathBonus = pathBonus,
		quest = GetQuest(player:GetID(), city),
		origin = origin,
		destination = SentientSystems_GetRouteEnd(originCity, city, "Destination"),
	}
end

-- Destinations are a call of their own: docs/design/core/mod/choices.md
function SentientSystems_GetTradeRouteChoices(player)
	local busy = SentientSystems_GetBusyTraders(player)
	local choices = {}

	for _, unit in player:GetUnits():Members() do
		if GameInfo.Units[unit:GetUnitType()].MakeTradeRoute and not busy[unit:GetID()] then
			local originCity = Cities.GetCityInPlot(unit:GetX(), unit:GetY())

			if originCity ~= nil then
				choices[#choices + 1] = {
					unit = unit:GetID(),
					name = Locale.Lookup(unit:GetName()),
					city = { owner = originCity:GetOwner(), id = originCity:GetID(), name = Locale.Lookup(originCity:GetName()) },
				}
			end
		end
	end

	return #choices > 0 and choices or nil
end

-- As ViewAvailableRoutes in TradeOverview.lua.
function SentientSystems_GetCityRoutes(playerID, cityID)
	local player = SentientSystems_GetPlayer(playerID)
	local originCity, failure = SentientSystems_FindCity(playerID, cityID)

	if failure ~= nil then
		error(failure, 0)
	end

	local manager = Game.GetTradeManager()
	local owners = { player }

	for _, other in ipairs(Game.GetPlayers()) do
		if other:GetID() ~= player:GetID() then
			owners[#owners + 1] = other
		end
	end

	local destinations = {}

	for _, owner in ipairs(owners) do
		for _, city in owner:GetCities():Members() do
			if manager:CanStartRoute(originCity:GetOwner(), originCity:GetID(), city:GetOwner(), city:GetID(), true) then
				destinations[#destinations + 1] = GetRouteDestination(player, originCity, city)
			end
		end
	end

	return SentientSystems_EncodeJson({
		city = { owner = originCity:GetOwner(), id = originCity:GetID(), name = Locale.Lookup(originCity:GetName()) },
		destinations = destinations,
	})
end
