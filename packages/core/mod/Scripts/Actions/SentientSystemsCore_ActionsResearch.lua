-- Research: docs/design/core/mod/actions/research.md

SentientSystems_Include("SentientSystemsCore_Research")

local function FindResearchRow(kind, typeName)
	local row = type(typeName) == "string" and kind.row(typeName) or nil

	if row == nil then
		return nil, tostring(typeName) .. " isn't a " .. kind.name .. ". Use a type from the " .. kind.choice .. " choice or the " .. kind.name .. " tree."
	end

	return row, nil
end

-- As STATUS_ART in TechTree.lua and CivicsTree.lua.
local function GetResearchTargetFailure(kind, store, row)
	local typeName = row[kind.typeColumn]

	if kind.has(store, row.Index) then
		return "You have " .. typeName .. " already."
	end

	if not kind.revealed(store, row.Index) then
		return typeName .. " isn't revealed yet. Use the type of a " .. kind.name .. " the " .. kind.name .. " tree names."
	end

	return nil
end

-- The game takes any target without prerequisites, so send the path.
local function RequestResearch(kind, store, playerID, row, append)
	local path = kind.path(store, row.Hash)

	if path == nil or #path == 0 then
		return "The game finds no path to " .. row[kind.typeColumn] .. "."
	end

	local parameters = {
		[PlayerOperations[kind.parameter]] = path,
		[PlayerOperations.PARAM_INSERT_MODE] = append and PlayerOperations.VALUE_APPEND or PlayerOperations.VALUE_EXCLUSIVE,
	}

	UI.RequestPlayerOperation(playerID, PlayerOperations[kind.operation], parameters)

	return nil
end

-- Timing: docs/findings/actions/action-timing.md
local QUEUE_EVENTS = { tech = "ResearchQueueChanged", civic = "CivicQueueChanged" }

local function ChooseResearch(playerID, kindName, typeName, append)
	local kind = SENTIENTSYSTEMS_RESEARCH_KINDS[kindName]
	local store = kind.store(SentientSystems_GetPlayer(playerID))
	local row, failure = FindResearchRow(kind, typeName)

	if failure ~= nil then
		return failure
	end

	failure = GetResearchTargetFailure(kind, store, row)

	if failure ~= nil then
		return failure
	end

	failure = RequestResearch(kind, store, playerID, row, append)

	return SentientSystems_Watched(failure, SentientSystems_WatchPlayer(playerID, QUEUE_EVENTS[kindName]))
end

function SentientSystems_SetResearch(playerID, tech, append)
	return SentientSystems_RunAction("SetResearch", ChooseResearch, playerID, "tech", tech, append)
end

function SentientSystems_SetCivic(playerID, civic, append)
	return SentientSystems_RunAction("SetCivic", ChooseResearch, playerID, "civic", civic, append)
end
