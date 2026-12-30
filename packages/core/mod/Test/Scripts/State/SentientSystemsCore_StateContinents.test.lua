local FakeGame = require("FakeGame")
local Game = require("Game")

local CONTINENTS = { { index = 3, type = "CONTINENT_PANGAEA" }, { index = 10, type = "CONTINENT_MU" } }

-- Mu first, so the tiles' order differs from the key's.
local PLOTS = {
	{ x = 0, y = 0, terrain = "TERRAIN_GRASS", continent = 10 },
	{ x = 1, y = 0, terrain = "TERRAIN_GRASS", continent = 10 },
	{ x = 2, y = 0, terrain = "TERRAIN_GRASS", continent = 3 },
	{ x = 3, y = 0, terrain = "TERRAIN_OCEAN" },
}

local PANGAEA = "{\"index\":3,\"name\":\"LOC_CONTINENT_PANGAEA_DESCRIPTION\",\"type\":\"CONTINENT_PANGAEA\"}"
local MU = "{\"index\":10,\"name\":\"LOC_CONTINENT_MU_DESCRIPTION\",\"type\":\"CONTINENT_MU\"}"

local function ContinentsFor(playerID, players)
	local env = Game.new()

	FakeGame.Install(env, { players = players, plots = PLOTS, continents = CONTINENTS })
	Game.run(env, "Scripts/State/SentientSystemsCore_State.lua")

	return env.SentientSystems_GetState(playerID):match("\"continents\":(%b[])")
end

describe("SentientSystems_GetContinentStates", function()
	it("lists each continent once, with its index, type, and name, in the order of the lens's key", function()
		assert.equal("[" .. PANGAEA .. "," .. MU .. "]", ContinentsFor(0, { [0] = { revealed = { { 0, 0 }, { 1, 0 }, { 2, 0 } } } }))
	end)

	it("leaves out a continent that the player has revealed none of", function()
		assert.equal("[" .. MU .. "]", ContinentsFor(0, { [0] = { revealed = { { 0, 0 } } } }))
	end)

	it("lists an agent's own continents, not those of the local player", function()
		local players = { [0] = { revealed = { { 0, 0 } } }, [1] = { revealed = { { 2, 0 } } } }

		assert.equal("[" .. MU .. "]", ContinentsFor(0, players))
		assert.equal("[" .. PANGAEA .. "]", ContinentsFor(1, players))
	end)

	it("is an empty list for a player who knows only tiles with no continent", function()
		assert.equal("[]", ContinentsFor(0, { [0] = { revealed = { { 3, 0 } } } }))
	end)
end)
