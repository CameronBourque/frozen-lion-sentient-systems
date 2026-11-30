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

-- Ends each open watch that waits for this event on this player's unit or
-- city, and prints its line once.
local function EndWatches(event, playerID, id)
	for token, watch in pairs(SentientSystems_OpenWatches) do
		if not watch.ended and watch.event == event and watch.playerID == playerID and watch.matchID == id then
			watch.ended = true
			SentientSystems_Print("ACTION_DONE", token)
		end
	end
end

-- Adds the handler that ends watches to the event, the first time a watch
-- waits for it. The event's first two arguments are the player ID and the ID
-- of the unit or city it is about. The game fires it only after the command
-- that opened the watch returns, so the handler is always there in time.
local function HandleEvent(event)
	if handledEvents[event] then
		return
	end

	handledEvents[event] = true
	Events[event].Add(SentientSystems_CatchErrors("EndWatches", function(playerID, id)
		EndWatches(event, playerID, id)
	end))
end

-- Opens a watch and returns what the result says of it: its token, and the
-- event it waits for.
function SentientSystems_OpenWatch(watch)
	if watch.event ~= nil then
		HandleEvent(watch.event)
	end

	SentientSystems_LastWatchToken = SentientSystems_LastWatchToken + 1
	SentientSystems_OpenWatches[SentientSystems_LastWatchToken] = watch

	return { token = SentientSystems_LastWatchToken, event = watch.event }
end


-- Returns the unit's row, or a row that says it is gone when it left the map,
-- such as a settler that founded a city.
local function GetChangedUnit(playerID, unitID)
	local unit = UnitManager.GetUnit(playerID, unitID)

	if unit == nil or not SentientSystems_IsUnitOnMap(unit) then
		return { id = unitID, gone = true }
	end

	return SentientSystems_GetUnitState(unit)
end

-- Returns the rows of the cities the watch names: the player's city on its
-- tile, which a founded city stands on.
local function GetChangedCities(watch)
	local tile = watch.cityAt
	local city = tile and Cities.GetCityInPlot(tile.x, tile.y)

	if city == nil or city:GetOwner() ~= watch.playerID then
		return {}
	end

	return { SentientSystems_GetCityState(Players[watch.playerID], city) }
end

local function GetChanged(token)
	local watch = SentientSystems_OpenWatches[token]

	if watch == nil then
		error("no open watch " .. tostring(token), 0)
	end

	SentientSystems_OpenWatches[token] = nil

	local units = {}

	for _, unitID in ipairs(watch.unitIDs or {}) do
		units[#units + 1] = GetChangedUnit(watch.playerID, unitID)
	end

	return { units = units, cities = GetChangedCities(watch), shown = watch.event == nil or watch.ended == true }
end

-- Closes the watch and returns the records it names as JSON, read now. shown
-- is false when the watch's event hasn't fired. Raises an error when no watch
-- has the token, such as after a load.
function SentientSystems_GetChanged(token)
	return SentientSystems_EncodeJson(GetChanged(token))
end
