local FakeGame = require("FakeGame")
local Game = require("Game")

local function Load(world)
	local env = Game.new()

	FakeGame.Install(env, world)
	Game.run(env, "Scripts/SentientSystemsCore_Game.lua")

	return env
end

-- Returns the game JSON of a world, for one player if the call names it.
local function GameOf(world, playerID)
	return Load(world).SentientSystems_GetGame(playerID)
end

describe("SentientSystems_GetGame", function()
	it("gives the turn and the local player with no player list", function()
		local world = { turn = 40, localPlayer = 2, players = { [2] = { nickName = "Ada" } } }

		assert.equal("{\"name\":\"Ada\",\"player\":2,\"turn\":40}", GameOf(world))
	end)

	it("gives the player that the call names", function()
		local world = { turn = 40, localPlayer = 2, players = { [2] = {}, [3] = { nickName = "Ada" } } }

		assert.equal("{\"name\":\"Ada\",\"player\":3,\"turn\":40}", GameOf(world, 3))
	end)

	it("gives the leader's name for a player that has no name", function()
		local world = { turn = 40, localPlayer = 2, players = { [2] = {} }, text = { LOC_LEADER_2_NAME = "Dido" } }

		assert.equal("{\"name\":\"Dido\",\"player\":2,\"turn\":40}", GameOf(world))
	end)

	it("gives no player with no list while the game has no local player", function()
		assert.equal("{\"turn\":40}", GameOf({ turn = 40, localPlayer = -1 }))
	end)

	it("gives the checkpoint ID once the game has one", function()
		assert.equal("{\"checkpoint\":\"b\",\"turn\":40}", GameOf({ turn = 40, localPlayer = -1, checkpoint = "b" }))
	end)
end)

describe("SentientSystems_SetCheckpoint", function()
	it("writes the ID, and gives it with the one before it", function()
		local world = { turn = 40, localPlayer = -1 }
		local env = Load(world)

		assert.equal("{\"checkpoint\":\"a\"}", env.SentientSystems_SetCheckpoint("a"))
		assert.equal("{\"checkpoint\":\"b\",\"previous\":\"a\"}", env.SentientSystems_SetCheckpoint("b"))
		assert.equal("b", world.checkpoint)
	end)
end)

describe("the player to act for with a player list", function()
	local env
	local active
	local dead
	local done
	local agents
	local seat
	local statement

	-- Player 0 is you, at the screen.
	local function PlayerNow()
		env = Game.new()
		env.Game = {
			GetCurrentGameTurn = function()
				return 40
			end,
			GetLocalPlayer = function()
				return seat
			end,
		}
		env.Players = {}
		env.PlayerConfigurations = {}

		for id = 0, 2 do
			env.Players[id] = {
				IsAlive = function()
					return not dead[id]
				end,
				IsTurnActive = function()
					return active[id] == true
				end,
			}
			env.PlayerConfigurations[id] = {
				GetNickName = function()
					return "Agent " .. id
				end,
			}
		end

		env.ExposedMembers = {
			SentientSystems = {
				agentPlayers = agents,
				getCheckpoint = function() end,
				isTurnDone = done and function(id)
					return done[id] == true
				end,
			},
		}
		Game.run(env, "Scripts/SentientSystemsCore_Game.lua")
		env.SentientSystems_OpenStatements = { [7] = statement }

		return env.SentientSystems_GetGame()
	end

	before_each(function()
		active = { [0] = true, true, true }
		dead = {}
		done = {}
		agents = { 1, 2 }
		seat = 0
		statement = nil
	end)

	it("is the first agent, never you", function()
		assert.equal("{\"name\":\"Agent 1\",\"player\":1,\"turn\":40}", PlayerNow())
	end)

	it("is the next agent once the first is done, though its turn is still active", function()
		done = { true }

		assert.equal("{\"name\":\"Agent 2\",\"player\":2,\"turn\":40}", PlayerNow())
	end)

	it("skips an agent whose turn isn't active, or who is out of the game", function()
		active[1] = false
		assert.equal("{\"name\":\"Agent 2\",\"player\":2,\"turn\":40}", PlayerNow())

		active[1] = true
		dead[1] = true
		assert.equal("{\"name\":\"Agent 2\",\"player\":2,\"turn\":40}", PlayerNow())
	end)

	it("is no one while your turn goes on after every agent is done", function()
		done = { true, true }

		assert.equal("{\"turn\":40}", PlayerNow())
	end)

	it("is the agent at its switch while a session waits for its answer", function()
		done = { true, true }
		seat = 2
		assert.equal("{\"turn\":40}", PlayerNow())

		statement = { from = 0, to = 2 }
		assert.equal("{\"name\":\"Agent 2\",\"player\":2,\"turn\":40}", PlayerNow())
	end)

	it("is no one while a session is open with an agent beside the seat", function()
		done = { true, true }
		statement = { from = 0, to = 2 }

		assert.equal("{\"turn\":40}", PlayerNow())
	end)

	it("is no one with an empty list", function()
		agents = {}

		assert.equal("{\"turn\":40}", PlayerNow())
	end)

	it("counts no agent as done with no done check", function()
		done = nil

		assert.equal("{\"name\":\"Agent 1\",\"player\":1,\"turn\":40}", PlayerNow())
	end)
end)
