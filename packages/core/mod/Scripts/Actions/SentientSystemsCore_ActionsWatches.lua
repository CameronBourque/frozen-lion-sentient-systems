-- Watches: docs/design/core/mod/actions/changes.md

-- Local, so a live reload, which drops the handlers, adds them again.
local handledEvents = {}

-- A global, so a live reload keeps them; a load loses them.
SentientSystems_OpenWatches = SentientSystems_OpenWatches or {}
SentientSystems_LastWatchToken = SentientSystems_LastWatchToken or 0

-- A nil event means none is confirmed, so the bridge waits a fixed time.
function SentientSystems_WatchUnit(playerID, unitID, event)
	return { event = event, playerID = playerID, matchID = unitID, unitIDs = { unitID } }
end

function SentientSystems_WatchPlayer(playerID, event)
	return { event = event, playerID = playerID, unitIDs = {} }
end

-- newUnits puts the units the action adds, such as a purchase's, in.
function SentientSystems_WatchCity(playerID, cityID, event, newUnits)
	return { event = event, playerID = playerID, matchID = cityID, unitIDs = {}, cityIDs = { cityID }, newUnits = newUnits }
end

-- Before CityMadePurchase: docs/findings/actions/action-timing.md
local NEW_UNIT_EVENT = "UnitAddedToMap"

local function OnWatchedEvent(event, playerID, id)
	for token, watch in pairs(SentientSystems_OpenWatches) do
		local isPlayer = not watch.ended and watch.playerID == playerID

		if isPlayer and watch.event == event and watch.matchID == id then
			watch.ended = true
			SentientSystems_Print("ACTION_DONE", token)
		elseif isPlayer and watch.newUnits and event == NEW_UNIT_EVENT then
			table.insert(watch.unitIDs, id)
		end
	end
end

-- The game fires it only after the command returns, so it's in time.
local function HandleEvent(event)
	if event == nil or handledEvents[event] then
		return
	end

	handledEvents[event] = true
	Events[event].Add(SentientSystems_CatchErrors("OnWatchedEvent", function(playerID, id)
		OnWatchedEvent(event, playerID, id)
	end))
end

function SentientSystems_OpenWatch(watch)
	HandleEvent(watch.event)

	if watch.newUnits then
		HandleEvent(NEW_UNIT_EVENT)
	end

	SentientSystems_LastWatchToken = SentientSystems_LastWatchToken + 1
	SentientSystems_OpenWatches[SentientSystems_LastWatchToken] = watch

	return { token = SentientSystems_LastWatchToken, event = watch.event }
end

-- A unit can leave the map, as a settler that founded a city does.
local function GetChangedUnit(playerID, unitID)
	local unit = SentientSystems_FindUnit(playerID, unitID)

	if unit == nil or not SentientSystems_IsUnitOnMap(unit) then
		return { id = unitID, gone = true }
	end

	return SentientSystems_GetUnitState(unit)
end

-- The tile's city is the one a settler founded.
local function GetChangedCities(watch)
	local cities = {}

	for _, cityID in ipairs(watch.cityIDs or {}) do
		cities[#cities + 1] = SentientSystems_FindCity(watch.playerID, cityID)
	end

	local tile = watch.cityAt
	local founded = tile and Cities.GetCityInPlot(tile.x, tile.y)

	if founded ~= nil and founded:GetOwner() == watch.playerID then
		cities[#cities + 1] = founded
	end

	local rows = {}

	for _, city in ipairs(cities) do
		rows[#rows + 1] = SentientSystems_GetCityState(Players[watch.playerID], city)
	end

	return rows
end

local function GetChanged(token)
	local watch = SentientSystems_OpenWatches[token]

	if watch == nil then
		error("no open watch " .. tostring(token), 0)
	end

	SentientSystems_OpenWatches[token] = nil

	local units = {}

	for _, unitID in ipairs(watch.unitIDs) do
		units[#units + 1] = GetChangedUnit(watch.playerID, unitID)
	end

	return {
		units = units,
		cities = GetChangedCities(watch),
		blockers = SentientSystems_GetBlockerState(watch.playerID),
		shown = watch.event == nil or watch.ended == true,
	}
end

-- Raises an error when no watch has the token, as after a load.
function SentientSystems_GetChanged(token)
	return SentientSystems_EncodeJson(GetChanged(token))
end
