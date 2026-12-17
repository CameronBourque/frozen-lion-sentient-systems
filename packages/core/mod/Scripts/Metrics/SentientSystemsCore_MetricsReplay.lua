-- Replay data: docs/design/evaluation/replay-data.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")

-- A turn the game recorded no value for has no pair.
local function GetTurnValues(values)
	local turnValues = {}

	for turn, value in pairs(values) do
		turnValues[#turnValues + 1] = { turn, value }
	end

	table.sort(turnValues, function(a, b)
		return a[1] < b[1]
	end)

	return turnValues
end

-- The end screen skips the barbarians, and city-states have no graph.
local function GetDataSetPlayers(index, firstTurn, lastTurn)
	local players = {}

	for playerID, values in pairs(GameSummary.CoalesceDataSet(index, firstTurn, lastTurn) or {}) do
		local player = Players[playerID]

		if player ~= nil and player:IsMajor() then
			players[#players + 1] = { player = playerID, values = GetTurnValues(values) }
		end
	end

	table.sort(players, function(a, b)
		return a.player < b.player
	end)

	return players
end

-- As RefreshGraphDataSets and ReplayGraphRefresh in EndGameReplayLogic.
function SentientSystems_GetReplayData()
	local firstTurn, lastTurn = GameConfiguration.GetStartTurn(), Game.GetCurrentGameTurn()
	local dataSets = {}

	for index = 0, GameSummary.GetDataSetCount() - 1 do
		if GameSummary.HasDataSetValues(index) then
			dataSets[#dataSets + 1] = {
				name = GameSummary.GetDataSetName(index),
				label = Locale.Lookup(GameSummary.GetDataSetDisplayName(index)),
				players = GetDataSetPlayers(index, firstTurn, lastTurn),
			}
		end
	end

	return SentientSystems_EncodeJson({ firstTurn = firstTurn, lastTurn = lastTurn, dataSets = dataSets })
end
