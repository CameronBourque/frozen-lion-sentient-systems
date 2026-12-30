-- Action results: docs/design/core/mod/actions/README.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")
SentientSystems_Include("SentientSystemsCore_Text")
SentientSystems_Include("SentientSystemsCore_Lookups")
SentientSystems_Include("SentientSystemsCore_Visibility")
SentientSystems_Include("SentientSystemsCore_Held")

local MAX_LISTED = 8

-- Ending the turn changes no record the agent reads in the same turn.
local UNWATCHED_ACTIONS = { CloseSessions = true, EndTurn = true }

-- The answers, the read-only peace check, and the end turn's own check.
local SESSION_ACTIONS = { CloseSessions = true, RespondToSession = true, RespondToDeal = true, GetPeaceResult = true, EndTurn = true }

-- The AI turns wait for the answer, so the agent answers first.
local function AnswerSessionsFirst(name, action)
	if SESSION_ACTIONS[name] then
		return action
	end

	return function(playerID, ...)
		local failure = SentientSystems_GetWaitingSessionFailure(playerID)

		if failure ~= nil then
			return failure
		end

		return action(playerID, ...)
	end
end

-- A Lua error comes back as a failure with the error's first line.
function SentientSystems_TryAction(name, action, ...)
	local noteAction = ExposedMembers.SentientSystems.noteAction

	if noteAction ~= nil then
		noteAction()
	end

	local ok, reason, fields = pcall(AnswerSessionsFirst(name, action), ...)

	if not ok then
		return name .. " failed: " .. tostring(reason):match("[^\n]*")
	end

	return reason, fields
end

function SentientSystems_RunAction(name, action, ...)
	local playerID = ...
	local reason, fields = SentientSystems_TryAction(name, action, ...)

	if reason == nil then
		local result = { ok = true }

		for key, value in pairs(fields or {}) do
			result[key] = value
		end

		if result.watch == nil and not result.held and not UNWATCHED_ACTIONS[name] then
			result.watch = SentientSystems_WatchPlayer(playerID)
		end

		if result.watch ~= nil then
			result.watch = SentientSystems_OpenWatch(result.watch)
		end

		return SentientSystems_EncodeJson(result)
	end

	return SentientSystems_EncodeJson({ ok = false, reason = tostring(reason) })
end

-- Watches: docs/design/core/mod/actions/changes.md
function SentientSystems_Watched(failure, watch)
	if failure ~= nil then
		return failure
	end

	return nil, { watch = watch }
end

function SentientSystems_FindUnit(playerID, unitID)
	local unit = UnitManager.GetUnit(playerID, unitID)

	if unit == nil then
		return nil, "Player " .. tostring(playerID) .. " has no unit " .. tostring(unitID) .. "."
	end

	return unit, nil
end

function SentientSystems_GetOffMapFailure(x, y)
	if x == nil or y == nil then
		return "That action needs a tile. Give x and y."
	end

	if not Map.IsPlot(x, y) then
		return "The tile (" .. x .. ", " .. y .. ") is off the map."
	end

	return nil
end

function SentientSystems_GetUnseenTileFailure(playerID, x, y)
	local offMap = SentientSystems_GetOffMapFailure(x, y)

	if offMap ~= nil then
		return offMap
	end

	if not SentientSystems_IsTileVisible(playerID, x, y) then
		return "You can't see that tile."
	end

	return nil
end

-- types holds the request kind's PARAM_X and PARAM_Y keys.
function SentientSystems_GetTileParams(types, x, y)
	return { [types.PARAM_X] = x, [types.PARAM_Y] = y }
end

-- plot is the target tile that a few operations check.
function SentientSystems_RequestUnitOperation(unit, operation, params, refusal, plot)
	if not UnitManager.CanStartOperation(unit, operation, plot, params) then
		return refusal
	end

	UnitManager.RequestOperation(unit, operation, params)

	return nil
end

function SentientSystems_HasTile(tiles, x, y)
	for _, tile in ipairs(tiles) do
		if tile.x == x and tile.y == y then
			return true
		end
	end

	return false
end

function SentientSystems_ListTiles(tiles)
	local listed = {}

	for i = 1, math.min(#tiles, MAX_LISTED) do
		listed[i] = "(" .. tiles[i].x .. ", " .. tiles[i].y .. ")"
	end

	local more = #tiles > MAX_LISTED and ", and " .. (#tiles - MAX_LISTED) .. " more" or ""

	return table.concat(listed, ", ") .. more
end

SentientSystems_Include("SentientSystemsCore_ActionsWatches")
SentientSystems_Include("SentientSystemsCore_ActionsUnits")
SentientSystems_Include("SentientSystemsCore_ActionsWmds")
SentientSystems_Include("SentientSystemsCore_ActionsCities")
SentientSystems_Include("SentientSystemsCore_ActionsTrade")
SentientSystems_Include("SentientSystemsCore_ActionsSpies")
SentientSystems_Include("SentientSystemsCore_ActionsResearch")
SentientSystems_Include("SentientSystemsCore_ActionsPolicies")
SentientSystems_Include("SentientSystemsCore_ActionsReligion")
SentientSystems_Include("SentientSystemsCore_ActionsGreatPeople")
SentientSystems_Include("SentientSystemsCore_ActionsGovernors")
SentientSystems_Include("SentientSystemsCore_ActionsEnvoys")
SentientSystems_Include("SentientSystemsCore_ActionsGreatWorks")
SentientSystems_Include("SentientSystemsCore_ActionsArtifacts")
SentientSystems_Include("SentientSystemsCore_ActionsCityFate")
SentientSystems_Include("SentientSystemsCore_ActionsWorldCongress")
SentientSystems_Include("SentientSystemsCore_ActionsDedications")
SentientSystems_Include("SentientSystemsCore_ActionsTurn")
SentientSystems_Include("SentientSystemsCore_ActionsDeals")
