-- The watches that wait for the game to show an action's effect, and the
-- changed records the bridge reads after. The UI script loads the state that
-- builds the records. See docs/design/core/mod/actions/changes.md.

-- The events with a handler, by name. Local, so a live reload, which drops
-- the script's handlers, adds them again.
local handledEvents = {}

-- The open watches, by token. A global, so a live reload keeps them. They are
-- lost when the game loads, which the bridge handles.
SentientSystems_OpenWatches = SentientSystems_OpenWatches or {}
SentientSystems_LastWatchToken = SentientSystems_LastWatchToken or 0

-- Returns a watch on the player's unit. event is the event that ends the wait,
-- or nil when no event is confirmed for the action, so the bridge waits a
-- fixed time.
function SentientSystems_WatchUnit(playerID, unitID, event)
	return { event = event, playerID = playerID, matchID = unitID, unitIDs = { unitID } }
end

-- Returns a watch on the player alone, for an action that changes no unit or
-- city. Its event names the player and nothing more.
function SentientSystems_WatchPlayer(playerID, event)
	return { event = event, playerID = playerID, unitIDs = {} }
end

-- Returns a watch on the player's city, as SentientSystems_WatchUnit does for a
-- unit. newUnits puts the units the action adds, such as a purchase's, in the
-- changes.
function SentientSystems_WatchCity(playerID, cityID, event, newUnits)
	return { event = event, playerID = playerID, matchID = cityID, unitIDs = {}, cityIDs = { cityID }, newUnits = newUnits }
end

-- The event that adds a unit to the map, with the player ID and the unit's
-- ID. A purchase fires it before CityMadePurchase. See
-- docs/findings/actions/action-timing.md.
local NEW_UNIT_EVENT = "UnitAddedToMap"

-- Ends each open watch that waits for this event on this player's unit or
-- city, and prints its line once. A new unit of the player goes in each open
-- watch that takes new units.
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

-- Adds the handler for watches to the event, the first time a watch needs it.
-- The event's first argument is the player ID, and its second the ID of the
-- unit or city it is about, if any. The game fires it only after the command
-- that opened the watch returns, so the handler is always there in time.
local function HandleEvent(event)
	if event == nil or handledEvents[event] then
		return
	end

	handledEvents[event] = true
	Events[event].Add(SentientSystems_CatchErrors("OnWatchedEvent", function(playerID, id)
		OnWatchedEvent(event, playerID, id)
	end))
end

-- Opens a watch and returns what the result says of it: its token, and the
-- event it waits for.
function SentientSystems_OpenWatch(watch)
	HandleEvent(watch.event)

	if watch.newUnits then
		HandleEvent(NEW_UNIT_EVENT)
	end

	SentientSystems_LastWatchToken = SentientSystems_LastWatchToken + 1
	SentientSystems_OpenWatches[SentientSystems_LastWatchToken] = watch

	return { token = SentientSystems_LastWatchToken, event = watch.event }
end

-- Returns the unit's row, or a row that says it is gone when it left the map,
-- such as a settler that founded a city.
local function GetChangedUnit(playerID, unitID)
	local unit = SentientSystems_FindUnit(playerID, unitID)

	if unit == nil or not SentientSystems_IsUnitOnMap(unit) then
		return { id = unitID, gone = true }
	end

	return SentientSystems_GetUnitState(unit)
end

-- Returns the rows of the cities the watch names: its cities by ID, and the
-- player's city on its tile, which a founded city stands on.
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

-- Closes the watch and returns the records it names as JSON, read now. shown
-- is false when the watch's event hasn't fired. Raises an error when no watch
-- has the token, such as after a load.
function SentientSystems_GetChanged(token)
	return SentientSystems_EncodeJson(GetChanged(token))
end
