local Game = require("Game")

local UUID = "^%x%x%x%x%x%x%x%x%-%x%x%x%x%-8%x%x%x%-[89ab]%x%x%x%-%x%x%x%x%x%x%x%x%x%x%x%x$"

describe("the checkpoint ID", function()
	local env
	local checkpoint
	local time

	-- The game's random numbers can start again from the same one.
	local function LoadScript()
		math.randomseed(7)
		Game.run(env, "Scripts/SentientSystemsCore_Checkpoints.lua")
		env.SentientSystems_RenewCheckpoint()

		return checkpoint
	end

	before_each(function()
		time = 1798701426
		checkpoint = nil
		env = Game.new()
		env.os = {
			time = function()
				return time
			end,
		}
		env.ExposedMembers = {
			SentientSystems = {
				setCheckpoint = function(id)
					checkpoint = id
				end,
			},
		}
	end)

	it("is a UUID that starts with the time", function()
		assert.matches(UUID, LoadScript())
		assert.equal("6b360172", checkpoint:sub(1, 8))
	end)

	it("differs after a load that starts the random numbers again", function()
		local first = LoadScript()

		time = time + 30

		assert.are_not.equal(first, LoadScript())
	end)

	it("is a new one after each save, also in the same second", function()
		local seen = { [LoadScript()] = true }

		for _ = 1, 20 do
			env.SentientSystems_RenewCheckpointAfterSave(0)
			assert.matches(UUID, checkpoint)
			assert.is_nil(seen[checkpoint])
			seen[checkpoint] = true
		end
	end)

	it("stays after a save that failed", function()
		local before = LoadScript()

		env.SentientSystems_RenewCheckpointAfterSave(3)

		assert.equal(before, checkpoint)
	end)
end)
