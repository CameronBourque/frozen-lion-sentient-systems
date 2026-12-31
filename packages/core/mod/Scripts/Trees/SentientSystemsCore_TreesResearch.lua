-- Tech and civic trees: docs/design/core/mod/trees.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")
SentientSystems_Include("SentientSystemsCore_Lookups")
SentientSystems_Include("SentientSystemsCore_Visibility")
SentientSystems_Include("SentientSystemsCore_Research")
SentientSystems_Include("SentientSystemsCore_ChoicesResearch")

local function Researched(kind, player)
	local store = kind.store(player)
	local count, highest = 0, nil

	for row in kind.rows() do
		if kind.has(store, row.Index) then
			count = count + 1

			if highest == nil or GameInfo.Eras[row.EraType].ChronologyIndex > GameInfo.Eras[highest].ChronologyIndex then
				highest = row.EraType
			end
		end
	end

	return count, highest
end

-- As PopulateItemData in TechTree.lua and CivicsTree.lua.
local TREES = {
	tech = {
		nodes = function()
			return UITree.GetAvailableTechs()
		end,
		name = "Name",
		prerequisites = "PrereqTechTypes",
	},
	civic = {
		nodes = function()
			return UITree.GetAvailableCivics()
		end,
		-- A civic node holds its index in CivicType, and its type in CivicName.
		name = "CivicName",
		prerequisites = "PrereqCivicTypes",
	},
}

-- As GetCurrentData in TechTree.lua and CivicsTree.lua.
local function Status(reader, row)
	if reader.kind.has(reader.store, row.Index) then
		return "researched"
	elseif row.Index == reader.current then
		return "current"
	elseif reader.kind.canProgress(reader.store, row.Index) then
		return "ready"
	end

	return "blocked"
end

-- Unrevealed nodes: docs/findings/choices/research.md
local function NodeNames(tree, reader, nodes)
	local names = {}
	local hidden = 0

	for _, node in ipairs(nodes) do
		if reader.kind.revealed(reader.store, reader.kind.row(node[tree.name]).Index) then
			names[node[tree.name]] = node[tree.name]
		else
			hidden = hidden + 1
			names[node[tree.name]] = "?" .. hidden
		end
	end

	return names
end

-- As PopulateNode in TechTree.lua and CivicsTree.lua.
local function Node(tree, reader, node, names)
	local row = reader.kind.row(node[tree.name])
	local status = Status(reader, row)
	local entry

	if names[node[tree.name]] == node[tree.name] then
		entry = reader.Option(row)
	else
		entry = { type = names[node[tree.name]], turns = reader.kind.turns(reader.store, row.Index) }

		local progress = reader.kind.progress(reader.store, row.Index)

		if progress > 0 then
			entry.progress = progress
		end
	end

	if status == "current" then
		entry.turns = reader.store:GetTurnsLeft()
	end

	if status == "researched" then
		entry.boost, entry.progress, entry.recommended = nil, nil, nil
	end

	if status == "researched" or entry.turns <= 0 then
		entry.turns = nil
	end

	entry.era = row.EraType
	entry.status = status
	entry.prerequisites = {}

	for i, prerequisite in ipairs(node[tree.prerequisites]) do
		entry.prerequisites[i] = names[prerequisite]
	end

	return entry
end

-- As the timeline in GetCurrentData marks it.
local function PlayerProgress(kind, player)
	local players = {}

	for _, other in ipairs(Game.GetPlayers({ Major = true })) do
		local id = other:GetID()

		if SentientSystems_IsKnownPlayer(player:GetID(), id) then
			local researched, era = Researched(kind, other)

			players[#players + 1] = { player = id, researched = researched, era = era }
		end
	end

	return players
end

local function GetTree(kindName, playerID)
	local player = SentientSystems_GetPlayer(playerID)

	local tree = TREES[kindName]
	local reader = SentientSystems_GetResearchReader(kindName, player)
	local nodes = tree.nodes()
	local names = NodeNames(tree, reader, nodes)
	local entries = {}

	for i, node in ipairs(nodes) do
		entries[i] = Node(tree, reader, node, names)
	end

	return SentientSystems_EncodeJson({ nodes = entries, players = PlayerProgress(reader.kind, player) })
end

function SentientSystems_GetTechTree(playerID)
	return GetTree("tech", playerID)
end

function SentientSystems_GetCivicTree(playerID)
	return GetTree("civic", playerID)
end
