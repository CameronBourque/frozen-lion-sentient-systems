local Game = require("Game")

local env
local calls

local function Visibility(playerID)
	local function Answer(name, value)
		return function(_, ...)
			calls[#calls + 1] = { name, playerID, ... }

			return value
		end
	end

	return { IsRevealed = Answer("IsRevealed", true), IsVisible = Answer("IsVisible", playerID == 1) }
end

before_each(function()
	env = Game.new()
	calls = {}
	env.ExposedMembers = {}
	env.PlayersVisibility = { [1] = Visibility(1), [2] = Visibility(2) }
end)

describe("SentientSystemsCore_Gameplay", function()
	it("shares whether a player sees a tile now", function()
		Game.run(env, "Scripts/SentientSystemsCore_Gameplay.lua")

		local shared = env.ExposedMembers.SentientSystems

		assert.is_true(shared.isVisible(1, 7, 3))
		assert.is_false(shared.isVisible(2, 40))
		assert.same({ { "IsVisible", 1, 7, 3 }, { "IsVisible", 2, 40 } }, calls)
	end)

	it("shares whether a player has revealed a tile", function()
		Game.run(env, "Scripts/SentientSystemsCore_Gameplay.lua")

		local shared = env.ExposedMembers.SentientSystems

		assert.is_true(shared.isRevealed(1, 7, 3))
		assert.is_true(shared.isRevealed(2, 40))
		assert.same({ { "IsRevealed", 1, 7, 3 }, { "IsRevealed", 2, 40 } }, calls)
	end)

	it("declares a war of the given kind, and says whether one is on", function()
		local wars = {}

		env.Players = {
			[2] = {
				GetDiplomacy = function()
					return {
						IsAtWarWith = function(_, otherID)
							return wars[otherID] ~= nil
						end,
						DeclareWarOn = function(_, otherID, ...)
							wars[otherID] = { ... }
						end,
					}
				end,
			},
		}
		Game.run(env, "Scripts/SentientSystemsCore_Gameplay.lua")

		local shared = env.ExposedMembers.SentientSystems

		assert.is_false(shared.isAtWar(2, 5))
		shared.declareWar(2, 5, 77)
		assert.is_true(shared.isAtWar(2, 5))
		assert.same({ [5] = { 77, true } }, wars)
	end)

	it("keeps the checkpoint ID and the last snapshot's in properties of the game", function()
		local properties = {}

		env.Game = {
			-- An unset property gives no value: docs/findings/game-api.md
			GetProperty = function(_, key)
				if properties[key] ~= nil then
					return properties[key]
				end
			end,
			SetProperty = function(_, key, value)
				properties[key] = value
			end,
		}
		Game.run(env, "Scripts/SentientSystemsCore_Gameplay.lua")

		local shared = env.ExposedMembers.SentientSystems

		assert.is_nil((shared.getCheckpoint()))
		shared.setCheckpoint("a")
		assert.equal("a", shared.getCheckpoint())
		assert.is_nil((shared.getSnapshot()))
		shared.setSnapshot("b")
		assert.equal("b", shared.getSnapshot())
		assert.same({ SENTIENT_SYSTEMS_CHECKPOINT = "a", SENTIENT_SYSTEMS_SNAPSHOT = "b" }, properties)
	end)

	it("replaces the table of an earlier game, and leaves another mod's alone", function()
		local agents = {}

		env.ExposedMembers = { SentientSystems = { agentPlayers = { 1 } }, SentientSystemsAgents = agents }

		Game.run(env, "Scripts/SentientSystemsCore_Gameplay.lua")

		assert.is_nil(env.ExposedMembers.SentientSystems.agentPlayers)
		assert.equal(agents, env.ExposedMembers.SentientSystemsAgents)
	end)
end)
