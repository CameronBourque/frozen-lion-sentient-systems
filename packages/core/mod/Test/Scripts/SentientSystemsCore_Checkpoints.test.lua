local Game = require("Game")

local UUID = "^%x%x%x%x%x%x%x%x%-%x%x%x%x%-8%x%x%x%-[89ab]%x%x%x%-%x%x%x%x%x%x%x%x%x%x%x%x$"

describe("the checkpoint ID", function()
	local env
	local checkpoint
	local time
	local savePath
	local snapshot

	-- The game's random numbers can start again from the same one.
	local function LoadScript()
		math.randomseed(7)
		Game.run(env, "Scripts/SentientSystemsCore_Checkpoints.lua")
		env.SentientSystems_StartCheckpoints()

		return checkpoint
	end

	before_each(function()
		time = 1798701426
		checkpoint = nil
		savePath = nil
		snapshot = nil
		env = Game.new()
		env.os = {
			time = function()
				return time
			end,
		}
		env.SaveLocations = { LOCAL_STORAGE = "local" }
		env.SaveTypes = { SINGLE_PLAYER = "single" }
		env.SaveLocationOptions = { NO_OPTIONS = 0 }
		env.UI = {
			GetSaveLocationPath = function(location, saveType, options)
				assert.same({ "local", "single", 0 }, { location, saveType, options })

				return savePath
			end,
		}
		env.ExposedMembers = {
			SentientSystems = {
				getCheckpoint = function()
					return checkpoint
				end,
				setCheckpoint = function(id)
					checkpoint = id
				end,
				getSnapshot = function()
					return snapshot
				end,
				setSnapshot = function(id)
					snapshot = id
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
		assert.same({}, env.printed)
		assert.equal("{\"next\":\"" .. before .. "\",\"saves\":[]}", env.SentientSystems_GetCheckpoints())
	end)

	it("is printed after a save, with the next one", function()
		local saved = LoadScript()

		env.SentientSystems_RenewCheckpointAfterSave(0)

		assert.same({ "[SENTIENTSYSTEMS] GAME_SAVED " .. saved .. " " .. checkpoint }, env.printed)
	end)

	it("is listed with the loaded one and those of the saves since the load, oldest first", function()
		checkpoint = "loaded"

		local first = LoadScript()

		env.SentientSystems_RenewCheckpointAfterSave(0)

		local second = checkpoint

		env.SentientSystems_RenewCheckpointAfterSave(0)

		assert.equal(string.format("{\"loaded\":\"loaded\",\"next\":\"%s\",\"saves\":[\"%s\",\"%s\"]}", checkpoint, first, second), env.SentientSystems_GetCheckpoints())
	end)

	it("is a new one after a win, which is listed as a save is", function()
		local first = LoadScript()
		local won, nextID = env.SentientSystems_UseCheckpoint()

		assert.equal(first, won)
		assert.equal(checkpoint, nextID)
		assert.are_not.equal(first, checkpoint)
		assert.same({}, env.printed)
		assert.equal(string.format("{\"next\":\"%s\",\"saves\":[\"%s\"]}", checkpoint, first), env.SentientSystems_GetCheckpoints())
	end)

	it("comes with the last snapshot's, once the bridge has made one of a save", function()
		local saved = LoadScript()

		env.SentientSystems_RenewCheckpointAfterSave(0)
		env.SentientSystems_KeepSnapshot(saved)

		assert.equal(string.format("{\"next\":\"%s\",\"saves\":[\"%s\"],\"snapshot\":\"%s\"}", checkpoint, saved, saved), env.SentientSystems_GetCheckpoints())
	end)

	it("comes with the loaded save's snapshot, once the bridge has restored it", function()
		checkpoint = "loaded"
		snapshot = "older"
		LoadScript()

		env.SentientSystems_KeepSnapshot("loaded")

		assert.equal("loaded", snapshot)
	end)

	it("keeps the last snapshot's when the bridge names a save from before a load", function()
		snapshot = "loaded"
		LoadScript()

		env.SentientSystems_RenewCheckpointAfterSave(0)
		env.SentientSystems_KeepSnapshot("other")

		assert.equal("loaded", snapshot)
	end)

	it("comes with the folder for memory snapshots, beside the game's own Single folder", function()
		local id = LoadScript()

		for _, path in ipairs({ "C:/Users/Zoë/Saves/Single", "C:/Users/Zoë/Saves/Single/" }) do
			savePath = path

			assert.equal("{\"folder\":\"C:/Users/Zoë/Saves/Sentient Systems/Memory\",\"next\":\"" .. id .. "\",\"saves\":[]}", env.SentientSystems_GetCheckpoints())
		end
	end)

	it("comes with no folder when the game's path has none above it", function()
		savePath = "Single"

		local id = LoadScript()

		assert.equal("{\"next\":\"" .. id .. "\",\"saves\":[]}", env.SentientSystems_GetCheckpoints())
	end)

	it("comes back after a save when the write at the load failed", function()
		Game.run(env, "Scripts/SentientSystemsCore_Checkpoints.lua")
		assert.equal("{\"saves\":[]}", env.SentientSystems_GetCheckpoints())

		env.SentientSystems_RenewCheckpointAfterSave(0)

		assert.matches(UUID, checkpoint)
		assert.same({}, env.printed)
		assert.equal("{\"next\":\"" .. checkpoint .. "\",\"saves\":[]}", env.SentientSystems_GetCheckpoints())
	end)
end)
