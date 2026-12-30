-- Unit actions: docs/design/core/mod/actions/units.md

-- Civ6Common.lua opens a dialog here, which has no call to answer.
function SentientSystems_GetWarFailure(playerID, unit, x, y, verb)
	if SentientSystems_IsTileVisible(playerID, x, y) then
		local wars = CombatManager.IsAttackChangeWarState(unit:GetComponentID(), x, y)

		if wars ~= nil and #wars > 0 then
			return verb .. " there would start a war with player " .. wars[1] .. "."
		end
	end

	return nil
end

-- No path may come after founding: docs/findings/actions/move-routes.md
local function HasRoute(unit, index)
	local path = UnitManager.GetMoveToPathEx(unit, index)
	local plots = path and path.plots or {}

	return plots[#plots] == index
end

-- The game's move check gives no reasons and passes any target.
local function GetMoveFailure(playerID, unit, x, y)
	local offMap = SentientSystems_GetOffMapFailure(x, y)

	if offMap ~= nil then
		return offMap
	end

	if x == unit:GetX() and y == unit:GetY() then
		return "The unit is already on that tile."
	end

	-- Air units deploy or attack instead of moving, as in Civ6Common.lua.
	if GameInfo.Units[unit:GetUnitType()].Domain == "DOMAIN_AIR" then
		return "Air units can't move. They rebase, deploy, or attack instead."
	end

	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	local war = SentientSystems_GetWarFailure(playerID, unit, x, y, "Moving")

	if war ~= nil then
		return war
	end

	local index = Map.GetPlot(x, y):GetIndex()
	if not HasRoute(unit, index) then
		return "The unit has no route to that tile. If an action just changed the map, such as founding a city, the game may still be updating, so try again."
	end

	return nil
end

local function MoveUnit(playerID, unitID, x, y)
	local unit, failure = SentientSystems_FindUnit(playerID, unitID)

	if failure ~= nil then
		return failure
	end

	failure = GetMoveFailure(playerID, unit, x, y)

	if failure ~= nil then
		return failure
	end

	local parameters = SentientSystems_GetTileParams(UnitOperationTypes, x, y)

	parameters[UnitOperationTypes.PARAM_MODIFIERS] = UnitOperationMoveModifiers.MOVE_IGNORE_UNEXPLORED_DESTINATION

	failure = SentientSystems_RequestUnitOperation(unit, UnitOperationTypes.MOVE_TO, parameters, "The game won't start that move.")

	-- It fires where the unit stops, which can be short of x, y.
	return SentientSystems_Watched(failure, SentientSystems_WatchUnit(playerID, unitID, "UnitMoveComplete"))
end

-- It never attacks: a tile with an enemy unit has no route.
function SentientSystems_MoveUnit(playerID, unitID, x, y)
	return SentientSystems_RunAction("MoveUnit", MoveUnit, playerID, unitID, x, y)
end

-- The game keeps a blocked move: docs/findings/actions/move-routes.md
local function CancelDeadMove(unit)
	local destination = UnitManager.GetQueuedDestination(unit)

	if destination == nil or destination < 0 or HasRoute(unit, destination) then
		return nil
	end

	UnitManager.RequestCommand(unit, UnitCommandTypes.CANCEL)

	local plot = Map.GetPlotByIndex(destination)

	return plot:GetX(), plot:GetY()
end

-- The UI script calls it when a move ends.
function SentientSystems_CancelDeadMove(playerID, unitID)
	local unit = UnitManager.GetUnit(playerID, unitID)
	local x, y = nil, nil

	if unit ~= nil then
		x, y = CancelDeadMove(unit)
	end

	if x ~= nil then
		SentientSystems_NoteMoveCancelled(playerID, unit, x, y)
	end
end

-- At turn start, since another unit can reveal a blocking tile.
function SentientSystems_CancelDeadMoves(playerID)
	for _, unit in Players[playerID]:GetUnits():Members() do
		SentientSystems_CancelDeadMove(playerID, unit:GetID())
	end
end

-- Each returns nil when it worked, or the reason it failed.
local ACTIONS = {}

-- Timing: docs/findings/actions/action-timing.md
local ACTION_EVENTS = {}

function SentientSystems_AddUnitAction(name, action, event)
	ACTIONS[name] = action
	ACTION_EVENTS[name] = event
end

-- Strength and not air: docs/findings/actions/trade.md
function SentientSystems_CanPillage(row)
	return row.Combat > 0 and row.Domain ~= "DOMAIN_AIR"
end

SentientSystems_Include("SentientSystemsCore_ActionsUnitStances")
SentientSystems_Include("SentientSystemsCore_ActionsUnitTiles")
SentientSystems_Include("SentientSystemsCore_ActionsUnitJobs")
SentientSystems_Include("SentientSystemsCore_ActionsUnitProduction")
SentientSystems_Include("SentientSystemsCore_ActionsUnitUpgrade")
SentientSystems_Include("SentientSystemsCore_ActionsUnitGreatPeople")
SentientSystems_Include("SentientSystemsCore_ActionsUnitReligion")
SentientSystems_Include("SentientSystemsCore_ActionsUnitFormations")
SentientSystems_Include("SentientSystemsCore_ActionsUnitTileOrders")
SentientSystems_Include("SentientSystemsCore_ActionsUnitAir")
SentientSystems_Include("SentientSystemsCore_ActionsUnitTransport")
SentientSystems_Include("SentientSystemsCore_ActionsUnitAttacks")

-- found_city also names the settler's tile, where the new city stands.
local function GetOrderWatch(playerID, unit, action)
	local watch = SentientSystems_WatchUnit(playerID, unit:GetID(), ACTION_EVENTS[action])

	if action == "found_city" then
		watch.cityAt = { x = unit:GetX(), y = unit:GetY() }
	end

	return watch
end

local function GetActionNames()
	local names = {}

	for name in pairs(ACTIONS) do
		names[#names + 1] = name
	end

	table.sort(names)

	return table.concat(names, ", ")
end

local function UnitAction(playerID, unitID, action, x, y, type)
	local unit, failure = SentientSystems_FindUnit(playerID, unitID)

	if failure ~= nil then
		return failure
	end

	if ACTIONS[action] == nil then
		return "Unknown unit action " .. tostring(action) .. ". The actions are " .. GetActionNames() .. "."
	end

	local fields

	failure, fields = ACTIONS[action](playerID, unit, x, y, type)

	if fields ~= nil then
		return failure, fields
	end

	return SentientSystems_Watched(failure, GetOrderWatch(playerID, unit, action))
end

SentientSystems_AddHeldAction("UnitAction", UnitAction, function(unitID, action)
	return action .. " order to unit " .. unitID
end)

function SentientSystems_UnitAction(playerID, unitID, action, x, y, type)
	return SentientSystems_RunAction("UnitAction", UnitAction, playerID, unitID, action, x, y, type)
end
