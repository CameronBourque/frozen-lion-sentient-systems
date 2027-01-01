local Game = require("Game")

local env
local calls
local marks
local defeated

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

local function AddPlayer(id)
	env.Players[id] = {
		IsAlive = function()
			return not defeated[id]
		end,
	}
	env.PlayerConfigurations[id] = {
		GetValue = function(_, key)
			if marks[id] == key then
				return true
			end
		end,
		SetSlotStatus = function(_, status)
			calls[#calls + 1] = { "slot", id, status }
		end,
	}
end

before_each(function()
	env = Game.new()
	calls = {}
	defeated = {}
	marks = { [0] = "SENTIENT_SYSTEMS_HUMAN", [1] = "SENTIENT_SYSTEMS_AGENT", [2] = "SENTIENT_SYSTEMS_AGENT" }
	env.SlotStatus = { SS_TAKEN = "taken", SS_COMPUTER = "computer" }
	env.Players = {}
	env.PlayerConfigurations = {}
	env.GameConfiguration = {
		GetParticipatingPlayerIDs = function()
			return { 0, 1, 2, 3 }
		end,
	}
	env.Network = {
		BroadcastPlayerInfo = function(id)
			calls[#calls + 1] = { "broadcast", id }
		end,
	}
	env.ExposedMembers = {
		SentientSystemsAgents = {
			moveSeat = function(id, viewerID)
				calls[#calls + 1] = { "switch", id, viewerID }
			end,
		},
	}

	for id = 0, 3 do
		AddPlayer(id)
	end

	Game.run(env, "UI/SentientSystemsAgents_Seats.lua")
end)

describe("SentientSystems_GetMarkedSeats", function()
	it("lists the agents and the people, and leaves out the native AI", function()
		local agents, people = env.SentientSystems_GetMarkedSeats()

		assert.same({ 1, 2 }, agents)
		assert.same({ 0 }, people)
	end)

	it("keeps a defeated player", function()
		defeated[1] = true

		assert.same({ 1, 2 }, (env.SentientSystems_GetMarkedSeats()))
	end)
end)

describe("SentientSystems_MakeSeatsHuman", function()
	before_each(function()
		env.Game = {
			GetLocalPlayer = function()
				return 0
			end,
		}
	end)

	it("makes every marked seat but yours human", function()
		marks[3] = "SENTIENT_SYSTEMS_HUMAN"

		env.SentientSystems_MakeSeatsHuman()

		assert.same({
			{ "slot", 1, "taken" },
			{ "broadcast", 1 },
			{ "slot", 2, "taken" },
			{ "broadcast", 2 },
			{ "slot", 3, "taken" },
			{ "broadcast", 3 },
		}, calls)
	end)

	it("leaves the seat of a defeated player alone", function()
		defeated[1] = true

		env.SentientSystems_MakeSeatsHuman()

		assert.same({ { "slot", 2, "taken" }, { "broadcast", 2 } }, calls)
	end)
end)

describe("SentientSystems_SwitchSeat", function()
	it("sets every other human seat back right after the switch to an agent", function()
		env.SentientSystems_SwitchSeat(1, 0)

		assert.same({
			{ "switch", 1, 0 },
			{ "slot", 2, "taken" },
			{ "broadcast", 2 },
			{ "slot", 0, "taken" },
			{ "broadcast", 0 },
		}, calls)
	end)

	it("sets the agents' seats back after the switch to you", function()
		env.SentientSystems_SwitchSeat(0, 0)

		assert.same({
			{ "switch", 0, 0 },
			{ "slot", 1, "taken" },
			{ "broadcast", 1 },
			{ "slot", 2, "taken" },
			{ "broadcast", 2 },
		}, calls)
	end)

	it("leaves the seat of a defeated player alone", function()
		defeated[1] = true

		env.SentientSystems_SwitchSeat(2, 0)

		assert.same({ { "switch", 2, 0 }, { "slot", 0, "taken" }, { "broadcast", 0 } }, calls)
	end)
end)
