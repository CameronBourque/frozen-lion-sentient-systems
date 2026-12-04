-- The replay data: the numbers the game records each turn for the graphs of
-- its end screen. Shape: bridge/src/metrics/replay.ts.

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")

-- Returns a player's values as a list of turn and value pairs, in turn order.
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

-- Returns the major players' values in one data set, in ID order. The end
-- screen skips the barbarians, and the city-states have no graph.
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

-- Returns every data set with values as JSON, from the game's first turn to
-- the current one, as RefreshGraphDataSets and ReplayGraphRefresh in
-- EndGameReplayLogic.lua read them. The bridge reads it through the stash, as
-- SentientSystems_Stash(SentientSystems_GetReplayData()).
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
