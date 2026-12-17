-- Research, as the choosers: docs/findings/choices/research.md

SentientSystems_Include("SentientSystemsCore_Text")
SentientSystems_Include("SentientSystemsCore_Research")

local KINDS = SENTIENTSYSTEMS_RESEARCH_KINDS

-- As GetResearchData and GetCivicData in TechAndCivicSupport.lua.
local function Boost(kind, store, row)
	for boost in GameInfo.Boosts() do
		if boost[kind.typeColumn] == row[kind.typeColumn] then
			return {
				percent = boost.Boost,
				trigger = SentientSystems_LookupText(boost.TriggerDescription),
				triggered = store:HasBoostBeenTriggered(row.Index),
			}
		end
	end
end

-- As GetData in both choosers.
local function Recommended(kind, player)
	local hashes = {}
	local strategicAI = player:GetGrandStrategicAI()

	for _, recommendation in pairs(strategicAI and kind.recommendations(strategicAI) or {}) do
		hashes[recommendation[kind.hashField]] = true
	end

	return hashes
end

-- UI states have no _G: docs/findings/lua/dialect.md
local function UnlocksReader(kind, playerID)
	if kind.unlocksFunction() == nil then
		include("TechAndCivicUnlockables")
	end

	local getUnlockables = kind.unlocksFunction()

	if getUnlockables == nil then
		return function()
			return nil
		end
	end

	local items = kind == KINDS.tech and GetFilteredUnlockableItems(playerID) or nil

	return function(row)
		local unlocks = {}

		for i, unlock in ipairs(getUnlockables(row[kind.typeColumn], playerID, items)) do
			unlocks[i] = unlock[1]
		end

		return unlocks
	end
end

-- As RealizePathMarkers in TechTree.lua.
local function QueuePositions(kind, store)
	local positions = {}

	for position, index in pairs(kind.queue(store) or {}) do
		positions[index] = position
	end

	return positions
end

-- The tech and civic trees use it too.
function SentientSystems_GetResearchReader(kindName, player)
	local kind = KINDS[kindName]
	local store = kind.store(player)
	local recommended = Recommended(kind, player)
	local unlocksOf = UnlocksReader(kind, player:GetID())
	local queued = QueuePositions(kind, store)
	local reader = { kind = kind, store = store, current = kind.current(store) }

	function reader.Option(row)
		local option = {
			type = row[kind.typeColumn],
			cost = kind.cost(store, row.Index),
			turns = kind.turns(store, row.Index),
			boost = Boost(kind, store, row),
			unlocks = unlocksOf(row),
		}
		local progress = kind.progress(store, row.Index)

		if progress > 0 then
			option.progress = progress
		end

		-- Drawn as a star, as PopulateUnlockablesForTech and ForCivic.
		if row.Description ~= nil then
			option.description = SentientSystems_LookupText(row.Description)
		end

		if recommended[row.Hash] then
			option.recommended = true
		end

		option.queue = queued[row.Index]

		return option
	end

	return reader
end

-- As GetData in both choosers.
local function IsResearchOption(reader, index)
	return index == reader.current or reader.kind.canProgress(reader.store, index)
end

local function GetResearchChoices(kindName, player)
	local reader = SentientSystems_GetResearchReader(kindName, player)
	local options = {}

	for row in reader.kind.rows() do
		if IsResearchOption(reader, row.Index) then
			local option = reader.Option(row)

			if row.Index == reader.current then
				option.current = true
			end

			options[#options + 1] = option
		end
	end

	return options
end

function SentientSystems_GetTechChoices(player)
	return GetResearchChoices("tech", player)
end

function SentientSystems_GetCivicChoices(player)
	return GetResearchChoices("civic", player)
end
