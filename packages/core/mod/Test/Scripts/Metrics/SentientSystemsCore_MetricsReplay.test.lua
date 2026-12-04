local Game = require("Game")

local env

-- A player that is major or not.
local function Player(isMajor)
	return {
		IsMajor = function()
			return isMajor
		end,
	}
end

-- Sets the game's data sets. Each has a name, a display name, and the values
-- that CoalesceDataSet gives for each player, or none when it has no values.
local function SetDataSets(dataSets)
	env.coalesced = {}
	env.GameSummary = {
		GetDataSetCount = function()
			return #dataSets
		end,
		GetDataSetName = function(index)
			return dataSets[index + 1].name
		end,
		GetDataSetDisplayName = function(index)
			return dataSets[index + 1].displayName
		end,
		HasDataSetValues = function(index)
			return dataSets[index + 1].values ~= nil
		end,
		CoalesceDataSet = function(index, firstTurn, lastTurn)
			env.coalesced[#env.coalesced + 1] = { index, firstTurn, lastTurn }

			return dataSets[index + 1].values
		end,
	}
end

before_each(function()
	env = Game.new()
	env.Game = {
		GetCurrentGameTurn = function()
			return 3
		end,
	}
	env.GameConfiguration = {
		GetStartTurn = function()
			return 1
		end,
	}
	env.Locale = {
		Lookup = function(key)
			return ({ LOC_CULTURE = "Player Culture", LOC_WONDERS = "Wonders Constructed" })[key] or key
		end,
	}
	-- 12 is a city-state, and 63 the barbarians.
	env.Players = { [0] = Player(true), [1] = Player(true), [12] = Player(false), [63] = Player(false) }
	SetDataSets({})
	Game.run(env, "Scripts/Metrics/SentientSystemsCore_MetricsReplay.lua")
end)

describe("SentientSystems_GetReplayData", function()
	it("gives each major player's values in each data set, by turn, in ID and turn order", function()
		SetDataSets({
			{
				name = "REPLAYDATASET_CULTURE",
				displayName = "LOC_CULTURE",
				values = {
					[1] = { [3] = 5.5, [1] = 0, [2] = 2 },
					[0] = { [1] = 0, [2] = 3, [3] = 4.25 },
					[12] = { [1] = 1 },
					[63] = { [1] = 0 },
				},
			},
		})

		assert.equal(
			"{\"dataSets\":[{\"label\":\"Player Culture\",\"name\":\"REPLAYDATASET_CULTURE\",\"players\":["
				.. "{\"player\":0,\"values\":[[1,0],[2,3],[3,4.25]]},"
				.. "{\"player\":1,\"values\":[[1,0],[2,2],[3,5.5]]}]}],"
				.. "\"firstTurn\":1,\"lastTurn\":3}",
			env.SentientSystems_GetReplayData()
		)
	end)

	it("reads each data set from the game's first turn to the current one", function()
		env.GameConfiguration.GetStartTurn = function()
			return 2
		end
		SetDataSets({ { name = "REPLAYDATASET_CULTURE", displayName = "LOC_CULTURE", values = {} } })

		env.SentientSystems_GetReplayData()

		assert.same({ { 0, 2, 3 } }, env.coalesced)
	end)

	it("gives no pair for a turn the game recorded no value for", function()
		SetDataSets({ { name = "REPLAYDATASET_TOTALWONDERSBUILT", displayName = "LOC_WONDERS", values = { [0] = { [3] = 1 } } } })

		assert.equal(
			"{\"dataSets\":[{\"label\":\"Wonders Constructed\",\"name\":\"REPLAYDATASET_TOTALWONDERSBUILT\",\"players\":["
				.. "{\"player\":0,\"values\":[[3,1]]}]}],\"firstTurn\":1,\"lastTurn\":3}",
			env.SentientSystems_GetReplayData()
		)
	end)

	it("leaves out a data set with no values, and gives no players for one the game gives nothing for", function()
		SetDataSets({
			{ name = "REPLAYDATASET_TOTALWARSDECLARED", displayName = "LOC_WARS" },
			{ name = "REPLAYDATASET_CULTURE", displayName = "LOC_CULTURE", values = false },
		})

		assert.equal(
			"{\"dataSets\":[{\"label\":\"Player Culture\",\"name\":\"REPLAYDATASET_CULTURE\",\"players\":[]}],\"firstTurn\":1,\"lastTurn\":3}",
			env.SentientSystems_GetReplayData()
		)
	end)
end)
