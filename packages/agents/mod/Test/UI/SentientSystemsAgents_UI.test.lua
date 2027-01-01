local Game = require("Game")
local Helpers = require("Helpers")

local MOD_ID = "A650D0FD-3418-4B54-8FC1-9B1DD42ECC89"

local env
local names
local humanSeats
local isMultiplayer
local modes

-- The marks of each player ID. An unmarked seat returns no value at all.
local function SetMarks(marks)
	env.GameConfiguration = {
		GetParticipatingPlayerIDs = function()
			return { 0, 1, 2, 3 }
		end,
		IsAnyMultiplayer = function()
			return isMultiplayer
		end,
		SetGameMode = function(mode)
			modes[#modes + 1] = mode
		end,
	}
	env.PlayerConfigurations = {}

	for id = 0, 3 do
		env.PlayerConfigurations[id] = {
			GetValue = function(_, key)
				if marks[id] == key then
					return true
				end
			end,
			GetNickName = function()
				return names[id] or ""
			end,
			GetLeaderName = function()
				return "LOC_LEADER_" .. id
			end,
			SetValue = function(_, _, name)
				names[id] = name
			end,
			SetSlotStatus = function(_, status)
				humanSeats[id] = status == "taken"
			end,
		}
	end
end

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	env.Events = Helpers.EventTable()
	env.LuaEvents = Helpers.EventTable()
	env.ExposedMembers = { SentientSystems = {} }
	env.GameModeTypes = { INTERNET = "internet" }
	env.Network = {
		BroadcastPlayerInfo = function() end,
		BroadcastGameConfig = function()
			modes[#modes + 1] = "sent"
		end,
	}
	env.Locale = {
		Lookup = function(key)
			return "text of " .. key
		end,
	}
	env.Game = {
		GetLocalPlayer = function()
			return 0
		end,
	}
	env.SlotStatus = { SS_TAKEN = "taken" }
	env.Players = {}

	for id = 0, 3 do
		env.Players[id] = {
			IsAlive = function()
				return true
			end,
		}
	end

	names = {}
	humanSeats = {}
	modes = {}
	isMultiplayer = true
	SetMarks({})
	env.Modding = {
		GetActiveMods = function()
			return {
				{ Id = "4873eb62-8ccc-4574-b784-dda455e74e68", Handle = 1 },
				{ Id = MOD_ID:lower(), Handle = 2 },
			}
		end,
		GetModProperty = function(handle, name)
			return handle == 2 and name == "Version" and "0.4.0" or nil
		end,
	}
end)

describe("SentientSystemsAgents_UI", function()
	it("prints its version once when it loads", function()
		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		assert.same({ "SentientSystemsAgents_UI loaded, version 0.4.0" }, env.printed)
	end)

	it("reports an error to the bridge and still loads", function()
		env.Modding.GetActiveMods = function()
			error("no mods", 0)
		end

		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		assert.same({ "[SENTIENTSYSTEMS] ERROR PrintAgentsVersion no mods" }, env.printed)
	end)
end)

describe("the player list", function()
	local function LoadScript()
		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		return env.ExposedMembers.SentientSystems.agentPlayers
	end

	it("holds the seats that the lobby marked as agents", function()
		SetMarks({ [0] = "SENTIENT_SYSTEMS_HUMAN", [1] = "SENTIENT_SYSTEMS_AGENT", [3] = "SENTIENT_SYSTEMS_AGENT" })

		assert.same({ 1, 3 }, LoadScript())
	end)

	it("is empty when the lobby marked only people", function()
		SetMarks({ [0] = "SENTIENT_SYSTEMS_HUMAN", [1] = "SENTIENT_SYSTEMS_HUMAN" })

		assert.same({}, LoadScript())
	end)

	it("isn't set when no seat has a mark", function()
		assert.is_nil(LoadScript())
	end)

	it("isn't set by a mark that reads false", function()
		env.PlayerConfigurations[1].GetValue = function()
			return false
		end

		assert.is_nil(LoadScript())
	end)

	it("reports an error when core made no shared table", function()
		env.ExposedMembers = {}

		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		assert.equal(2, #env.printed)
		assert.is_truthy(env.printed[2]:find("[SENTIENTSYSTEMS] ERROR ShareWithCore", 1, true))
	end)
end)

describe("the names", function()
	it("go to the seats that the lobby marked and that have none", function()
		names[3] = "Ada"
		SetMarks({ [0] = "SENTIENT_SYSTEMS_HUMAN", [1] = "SENTIENT_SYSTEMS_AGENT", [3] = "SENTIENT_SYSTEMS_AGENT" })

		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		assert.same({ [0] = "text of LOC_LEADER_0", [1] = "text of LOC_LEADER_1", [3] = "Ada" }, names)
	end)
end)

describe("a local game", function()
	local MARKS = { [0] = "SENTIENT_SYSTEMS_HUMAN", [1] = "SENTIENT_SYSTEMS_AGENT", [3] = "SENTIENT_SYSTEMS_HUMAN" }

	local function LoadScript(marks)
		SetMarks(marks)
		Game.run(env, "UI/SentientSystemsAgents_UI.lua")
	end

	it("gets its human seats as the script loads", function()
		isMultiplayer = false
		LoadScript(MARKS)

		assert.same({ [1] = true, [3] = true }, humanSeats)
	end)

	it("gets a hosted game's mode only once the loading screen closes", function()
		isMultiplayer = false
		LoadScript(MARKS)
		assert.same({}, modes)

		Helpers.Fire(env.Events, "LoadScreenClose")
		assert.same({ "internet", "sent" }, modes)
	end)

	it("keeps a hosted game's seats and mode as the host set them", function()
		LoadScript(MARKS)
		Helpers.Fire(env.Events, "LoadScreenClose")

		assert.same({}, humanSeats)
		assert.same({}, modes)
	end)

	it("leaves a game with no marks alone", function()
		isMultiplayer = false
		LoadScript({})
		Helpers.Fire(env.Events, "LoadScreenClose")

		assert.same({}, humanSeats)
		assert.same({}, modes)
	end)
end)

describe("the turn ends", function()
	it("give core the hold, the checks, and the notes of an action and a denouncement, with or without marks", function()
		Game.run(env, "UI/SentientSystemsAgents_UI.lua")

		assert.equal(env.SentientSystems_HoldForAgent, env.ExposedMembers.SentientSystems.holdRequest)
		assert.equal(env.SentientSystems_IsTurnDone, env.ExposedMembers.SentientSystems.isTurnDone)
		assert.equal(env.SentientSystems_NoteAction, env.ExposedMembers.SentientSystems.noteAction)
		assert.equal(env.SentientSystems_CanDenounceAnyone, env.ExposedMembers.SentientSystems.canDenounceAnyone)
		assert.equal(env.SentientSystems_NoteDenouncement, env.ExposedMembers.SentientSystems.noteDenouncement)
	end)

	it("do nothing in a game with no marks", function()
		env.Game = {
			GetCurrentGameTurn = function()
				return 5
			end,
			GetLocalPlayer = function()
				return 1
			end,
		}
		Game.run(env, "UI/SentientSystemsAgents_UI.lua")
		env.printed = {}

		Helpers.Fire(env.Events, "GameCoreEventPublishComplete")
		Helpers.Fire(env.Events, "LocalPlayerChanged", 1)
		Helpers.Fire(env.Events, "PlayerTurnActivated", 1, false)

		assert.same({}, env.printed)
	end)
end)

describe("the load order", function()
	it("puts the script after core's, which has none", function()
		local function ReadLoadOrder(path)
			local file = assert(io.open(path))
			local text = file:read("*a")

			file:close()

			return tonumber(text:match("<AddUserInterfaces.-</AddUserInterfaces>"):match("<LoadOrder>(%d+)</LoadOrder>"))
		end

		assert.is_nil(ReadLoadOrder("packages/core/mod/SentientSystemsCore.modinfo"))
		assert.equal(100, ReadLoadOrder("packages/agents/mod/SentientSystemsAgents.modinfo"))
	end)
end)
