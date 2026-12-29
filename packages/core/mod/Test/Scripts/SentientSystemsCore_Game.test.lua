local FakeGame = require("FakeGame")
local Game = require("Game")

-- Returns the game JSON of a world, with what the agent players mod shares.
local function GameOf(world, shared)
	local env = Game.new()

	FakeGame.Install(env, world)
	env.ExposedMembers.SentientSystems = shared or {}
	Game.run(env, "Scripts/SentientSystemsCore_Game.lua")

	return env.SentientSystems_GetGame()
end

describe("SentientSystems_GetGame", function()
	it("gives the turn and the local player with no player list", function()
		assert.equal("{\"player\":2,\"turn\":40}", GameOf({ turn = 40, localPlayer = 2 }))
	end)

	it("gives no player with no list while the game has no local player", function()
		assert.equal("{\"turn\":40}", GameOf({ turn = 40, localPlayer = -1 }))
	end)
end)

describe("the player to act for with a player list", function()
	local env
	local active
	local dead
	local done
	local agents

	-- Player 0 is you, at the screen.
	local function PlayerNow()
		env = Game.new()
		env.Game = {
			GetCurrentGameTurn = function()
				return 40
			end,
			GetLocalPlayer = function()
				return 0
			end,
		}
		env.Players = {}

		for id = 0, 2 do
			env.Players[id] = {
				IsAlive = function()
					return not dead[id]
				end,
				IsTurnActive = function()
					return active[id] == true
				end,
			}
		end

		env.ExposedMembers = {
			SentientSystems = {
				agentPlayers = agents,
				isTurnDone = done and function(id)
					return done[id] == true
				end,
			},
		}
		Game.run(env, "Scripts/SentientSystemsCore_Game.lua")

		return env.SentientSystems_GetGame()
	end

	before_each(function()
		active = { [0] = true, true, true }
		dead = {}
		done = {}
		agents = { 1, 2 }
	end)

	it("is the first agent, never you", function()
		assert.equal("{\"player\":1,\"turn\":40}", PlayerNow())
	end)

	it("is the next agent once the first is done, though its turn is still active", function()
		done = { true }

		assert.equal("{\"player\":2,\"turn\":40}", PlayerNow())
	end)

	it("skips an agent whose turn isn't active, or who is out of the game", function()
		active[1] = false
		assert.equal("{\"player\":2,\"turn\":40}", PlayerNow())

		active[1] = true
		dead[1] = true
		assert.equal("{\"player\":2,\"turn\":40}", PlayerNow())
	end)

	it("is no one while your turn goes on after every agent is done", function()
		done = { true, true }

		assert.equal("{\"turn\":40}", PlayerNow())
	end)

	it("is no one with an empty list", function()
		agents = {}

		assert.equal("{\"turn\":40}", PlayerNow())
	end)

	it("counts no agent as done with no done check", function()
		done = nil

		assert.equal("{\"player\":1,\"turn\":40}", PlayerNow())
	end)
end)
