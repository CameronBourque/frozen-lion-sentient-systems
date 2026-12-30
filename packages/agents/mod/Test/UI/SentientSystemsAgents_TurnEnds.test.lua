local Game = require("Game")
local Helpers = require("Helpers")

local YOU, AGENT_1, AGENT_2 = 0, 1, 2

local env
local seat
local pendingSeat
local turn
local playing
local defeated
local sent
local switches
local viewers
local camera
local onEndTurn
local units
local isClaimed
local requests
local session
local log

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

local function AddPlayer(id, mark)
	env.Players[id] = {
		IsAlive = function()
			return not defeated[id]
		end,
		IsTurnActive = function()
			return playing[id] == true
		end,
		GetUnits = function()
			return {
				Members = function()
					return ipairs(id == YOU and units or {})
				end,
			}
		end,
	}
	env.PlayerConfigurations[id] = {
		GetValue = function(_, key)
			if key == mark then
				return true
			end
		end,
		GetNickName = function()
			return "Named"
		end,
		SetSlotStatus = function() end,
	}
end

-- Core sends the end turn of the local player only.
local function SendHeldRequest(name, playerID, ...)
	assert.equal(seat, playerID)
	env.ExposedMembers.SentientSystems.noteAction()
	sent[#sent + 1] = { name, playerID, ... }

	if name == "EndTurn" then
		playing[playerID] = false
		onEndTurn(playerID)
	end
end

before_each(function()
	env = Game.new()
	seat, pendingSeat, turn = YOU, nil, 5
	defeated, sent, switches, viewers = {}, {}, {}, {}
	playing = { [YOU] = true, [AGENT_1] = true, [AGENT_2] = true }
	onEndTurn = function() end
	units = {}
	isClaimed, requests, session, log = true, {}, nil, {}
	camera = "your units"
	env.UI = {
		GetMapLookAtWorldTarget = function()
			return camera, 0
		end,
		LookAtPosition = function(x)
			camera = x
		end,
	}
	env.UnitManager = {
		GetQueuedDestination = function(unit)
			return unit.destination
		end,
	}
	-- One row, so a plot's index is its x.
	env.Map = {
		GetPlot = function(x)
			return {
				GetIndex = function()
					return x
				end,
			}
		end,
	}
	env.Game = {
		GetCurrentGameTurn = function()
			return turn
		end,
		GetLocalPlayer = function()
			return seat
		end,
	}
	env.GameConfiguration = {
		GetParticipatingPlayerIDs = function()
			return { 0, 1, 2, 3 }
		end,
	}
	env.Network = { BroadcastPlayerInfo = function() end }
	env.Locale = {
		Lookup = function(key)
			return key
		end,
	}
	env.Events = Helpers.EventTable()
	env.LuaEvents = Helpers.EventTable()
	env.Modding = {
		GetActiveMods = function()
			return {}
		end,
	}
	env.NotificationManager = {
		GetList = function(playerID)
			local ids = {}

			for id in ipairs(requests[playerID] or {}) do
				ids[#ids + 1] = id
			end

			return ids
		end,
		Find = function(playerID, id)
			return requests[playerID][id]
		end,
	}
	env.SlotStatus = { SS_TAKEN = "taken" }
	env.Players = {}
	env.PlayerConfigurations = {}
	AddPlayer(YOU, "SENTIENT_SYSTEMS_HUMAN")
	AddPlayer(AGENT_1, "SENTIENT_SYSTEMS_AGENT")
	AddPlayer(AGENT_2, "SENTIENT_SYSTEMS_AGENT")
	AddPlayer(3)
	env.ExposedMembers = {
		SentientSystems = {
			sendHeldRequest = SendHeldRequest,
			isSeatClaimed = function()
				return isClaimed
			end,
			findSessionFromOther = function(playerID)
				return playerID == seat and session or nil
			end,
			closeSessions = function(playerID)
				log[#log + 1] = "closed for " .. playerID
				session = nil
			end,
		},
		SentientSystemsAgents = {
			moveSeat = function(id, viewerID)
				assert.is_nil(pendingSeat)
				pendingSeat = id
				switches[#switches + 1] = id
				viewers[#viewers + 1] = viewerID
			end,
		},
	}
	Game.run(env, "UI/SentientSystemsAgents_UI.lua")
end)

-- The game runs these until no switch is left to finish.
local function RunGame()
	env.SentientSystems_EndAgentTurns()

	while pendingSeat ~= nil do
		-- A batch of events can come before the switch is done.
		env.SentientSystems_EndAgentTurns()
		seat, pendingSeat = pendingSeat, nil
		-- The game moves it to the new local player's capital.
		camera = "capital of " .. seat
		env.SentientSystems_FinishSwitch(seat)
		env.SentientSystems_EndAgentTurns()
	end
end

local function EndYourTurn()
	Helpers.Fire(env.LuaEvents, "SentientSystemsAgents_EndTurn")
	playing[YOU] = false
	RunGame()
end

local function BeginTurn(id, isFirstTime)
	playing[id] = true
	Helpers.Fire(env.Events, "PlayerTurnActivated", id, isFirstTime)
end

local function CancelYourTurn()
	Helpers.Fire(env.LuaEvents, "SentientSystemsAgents_CancelEndTurn")
end

local function ActAsAgent()
	env.ExposedMembers.SentientSystems.noteAction()
end

local function EndAgentTurn(id)
	env.SentientSystems_HoldForAgent("EndTurn", id)
end

describe("simultaneous turns", function()
	it("end after yours, one agent at a time, and give your seat back", function()
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		RunGame()

		assert.same({}, switches)

		EndYourTurn()

		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
		assert.same({ YOU, YOU, YOU }, viewers)
		assert.equal("your units", camera)
		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
		assert.equal(YOU, seat)
	end)

	it("keep the camera where you moved it between two switches", function()
		playing[AGENT_2] = false
		EndAgentTurn(AGENT_1)
		EndYourTurn()

		camera = "an enemy city"
		playing[AGENT_2] = true
		EndAgentTurn(AGENT_2)
		RunGame()

		assert.same({ AGENT_1, YOU, AGENT_2, YOU }, switches)
		assert.equal("an enemy city", camera)
	end)

	it("wait for an agent that ends after you, and start from its end turn", function()
		EndAgentTurn(AGENT_1)
		EndYourTurn()

		assert.same({}, switches)

		-- With no batch of game events in between.
		EndAgentTurn(AGENT_2)

		assert.same({ AGENT_1 }, switches)

		RunGame()

		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
	end)

	it("send an agent's other requests before its end turn", function()
		env.SentientSystems_HoldForAgent("ProposePeace", AGENT_1, 4)
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		EndYourTurn()

		assert.same({ { "ProposePeace", AGENT_1, 4 }, { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
	end)

	it("start nothing for a request that isn't an end turn", function()
		EndYourTurn()
		env.SentientSystems_HoldForAgent("ProposePeace", AGENT_1, 4)

		assert.same({}, switches)
	end)

	it("aren't done on the next turn", function()
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		EndYourTurn()
		turn = 6
		playing = { [AGENT_1] = true, [AGENT_2] = true }
		RunGame()

		assert.equal(3, #switches)
		assert.is_false(env.ExposedMembers.SentientSystems.isTurnDone(AGENT_1))
	end)
end)

describe("the requests that wait for an agent", function()
	-- A request opens a session with player 4, unless it opens nothing.
	local function AddRequest(playerID, name, change)
		local request = {
			GetTypeName = function()
				return "NOTIFICATION_DIPLOMACY_SESSION"
			end,
			IsDismissed = function(self)
				return self.isDismissed == true
			end,
			Activate = function(self, isLocal)
				assert.is_true(isLocal)
				assert.equal(playerID, seat)
				log[#log + 1] = "opened " .. name

				if not self.opensNothing then
					self.isDismissed = true
					session = 4
				end
			end,
		}

		for key, value in pairs(change or {}) do
			request[key] = value
		end

		requests[playerID] = requests[playerID] or {}
		table.insert(requests[playerID], request)
	end

	-- Enough for the game to open or skip each request.
	local function RunBatches()
		for _ = 1, 25 do
			RunGame()
		end
	end

	local function Answer()
		session = nil
		RunBatches()
	end

	before_each(function()
		env.SentientSystems_HoldForAgent("ProposePeace", AGENT_1, 4)
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
	end)

	it("open one at a time at its switch, before anything it sends", function()
		AddRequest(AGENT_1, "warning")
		AddRequest(AGENT_1, "deal")
		EndYourTurn()
		RunBatches()

		assert.same({ "opened warning" }, log)

		Answer()

		assert.same({ "opened warning", "opened deal" }, log)
		assert.same({}, sent)
		assert.same({ AGENT_1 }, switches)

		Answer()

		assert.same({ { "ProposePeace", AGENT_1, 4 }, { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
	end)

	it("are tried once when they open nothing, also on the next turn", function()
		AddRequest(AGENT_1, "withdrawn deal", { opensNothing = true })
		EndYourTurn()

		assert.same({}, sent)

		RunBatches()

		assert.equal(3, #sent)

		turn = 6
		playing = { [AGENT_1] = true, [AGENT_2] = true }
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		RunGame()

		assert.equal(5, #sent)
		assert.same({ "opened withdrawn deal" }, log)
	end)

	it("leave out other notifications and those that opened before", function()
		AddRequest(AGENT_1, "old", { isDismissed = true })
		AddRequest(AGENT_1, "city", {
			GetTypeName = function()
				return "NOTIFICATION_CITY_GROWTH"
			end,
		})
		EndYourTurn()

		assert.same({}, log)
		assert.equal(3, #sent)
	end)

	it("stay closed for a later turn while nothing plays the agents", function()
		isClaimed = false
		AddRequest(AGENT_1, "deal")
		EndYourTurn()

		assert.same({}, log)
		assert.equal(3, #sent)
	end)

	it("close with no answer when the run stops while one is open, and leave the next one", function()
		AddRequest(AGENT_1, "warning")
		AddRequest(AGENT_1, "deal")
		EndYourTurn()
		isClaimed = false
		RunBatches()

		assert.same({ "opened warning", "closed for 1" }, log)
		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
		assert.equal(YOU, seat)
	end)

	it("hold back the end turn when the agent's turn begins again meanwhile", function()
		AddRequest(AGENT_1, "deal")
		EndYourTurn()
		BeginTurn(AGENT_1, false)

		assert.same({}, sent)
	end)

	it("let the round go on when the agent is defeated while one is open", function()
		AddRequest(AGENT_1, "deal")
		EndYourTurn()
		defeated[AGENT_1], session = true, nil
		RunBatches()

		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
		assert.same({ { "EndTurn", AGENT_2 } }, sent)
	end)
end)

describe("one at a time", function()
	before_each(function()
		playing = { [YOU] = true }
		onEndTurn = function(id)
			if id == AGENT_1 then
				playing[AGENT_2] = true
			end
		end
	end)

	it("give your seat back while the next agent thinks", function()
		RunGame()
		playing[AGENT_1] = true
		EndYourTurn()

		assert.same({}, switches)

		EndAgentTurn(AGENT_1)
		RunGame()

		assert.same({ AGENT_1, YOU }, switches)

		EndAgentTurn(AGENT_2)
		RunGame()

		assert.same({ AGENT_1, YOU, AGENT_2, YOU }, switches)
		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
	end)
end)

describe("dynamic turns", function()
	it("end the agent at war with you after the others", function()
		playing = { [YOU] = true, [AGENT_2] = true }
		onEndTurn = function(id)
			if id == AGENT_2 then
				playing[AGENT_1] = true
			end
		end
		EndAgentTurn(AGENT_2)
		EndYourTurn()

		assert.same({ AGENT_2, YOU }, switches)

		EndAgentTurn(AGENT_1)
		RunGame()

		assert.same({ AGENT_2, YOU, AGENT_1, YOU }, switches)
	end)
end)

describe("a round that goes wrong", function()
	before_each(function()
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
	end)

	it("goes on when an agent is defeated before its switch is done", function()
		playing[YOU] = false
		env.SentientSystems_EndAgentTurns()
		defeated[AGENT_1] = true
		RunGame()

		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
		assert.same({ { "EndTurn", AGENT_2 } }, sent)
	end)

	it("goes on when an agent is defeated in the seat, with its turn still active", function()
		onEndTurn = function(id)
			if id == AGENT_1 then
				playing[id] = true
				defeated[id] = true
			end
		end
		EndYourTurn()

		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
	end)

	it("goes on when an agent's turn begins again after the switch away from it", function()
		local begunAgain = false

		onEndTurn = function(id)
			if id == AGENT_2 and not begunAgain then
				begunAgain = true
				playing[AGENT_1] = true
			end
		end
		EndYourTurn()

		assert.same({ AGENT_1, AGENT_2, AGENT_1, YOU }, switches)
	end)

	it("waits in the seat while the agent's end turn is on its way", function()
		onEndTurn = function(id)
			playing[id] = true
		end
		EndYourTurn()
		RunGame()

		assert.same({ AGENT_1 }, switches)
		assert.equal(1, #sent)
	end)

	it("leaves a switch that the mod didn't make alone", function()
		playing[YOU] = false
		env.SentientSystems_EndAgentTurns()
		env.SentientSystems_FinishSwitch(AGENT_2)

		assert.same({}, sent)
		assert.same({ AGENT_1 }, switches)
	end)
end)

describe("a turn that begins again during a switch", function()
	-- The first end turn of the agent in the seat is lost.
	local function LoseFirstEndTurn(id, isFirstTime)
		local isLost = false

		onEndTurn = function(endedID)
			if endedID == id and not isLost then
				isLost = true
				playing[id] = true
			end
		end
		EndYourTurn()
		env.SentientSystems_EndTurnAgain(id, isFirstTime)
		RunGame()
	end

	before_each(function()
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
	end)

	it("is ended again at once when it is the agent's in the seat", function()
		LoseFirstEndTurn(AGENT_1, false)

		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
	end)

	it("gets no second end turn when the agent's turn begins for the first time", function()
		LoseFirstEndTurn(AGENT_1, true)

		assert.same({ { "EndTurn", AGENT_1 } }, sent)
	end)

	it("gets no second end turn before the switch to the agent is done", function()
		playing[YOU] = false
		env.SentientSystems_EndAgentTurns()
		BeginTurn(AGENT_1, false)

		assert.same({}, sent)

		RunGame()

		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
	end)

	it("is ended again after the switch back when it is yours, and the other agents follow", function()
		onEndTurn = function(id)
			if id == AGENT_1 then
				BeginTurn(YOU, false)
			end
		end
		EndYourTurn()

		assert.same({ AGENT_1, YOU, AGENT_2, YOU }, switches)
		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", YOU }, { "EndTurn", AGENT_2 } }, sent)
	end)

	it("isn't ended when it is your next turn", function()
		onEndTurn = function(id)
			if id == AGENT_1 then
				BeginTurn(YOU, false)
				playing[YOU] = false
			elseif id == AGENT_2 then
				turn = 6
				BeginTurn(YOU, true)
			end
		end
		EndYourTurn()

		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
		assert.is_true(playing[YOU])
	end)

	it("is ended once, not in the switches of a later round", function()
		onEndTurn = function(id)
			if id == AGENT_1 and turn == 5 then
				BeginTurn(YOU, false)
			end
		end
		EndYourTurn()
		turn = 6
		playing = { [AGENT_1] = true, [AGENT_2] = true }
		sent = {}
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		RunGame()

		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
	end)
end)

describe("your turn that begins again while the agents act", function()
	before_each(function()
		EndYourTurn()
	end)

	it("is ended again after each agent's action", function()
		for _ = 1, 2 do
			ActAsAgent()
			BeginTurn(YOU, false)
		end

		assert.same({ { "EndTurn", YOU }, { "EndTurn", YOU } }, sent)
		assert.is_false(playing[YOU])
		assert.same({}, switches)
	end)

	it("lets the round end with no click from you", function()
		ActAsAgent()
		BeginTurn(YOU, false)
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		RunGame()

		assert.same({ { "EndTurn", YOU }, { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
	end)

	it("stays active when you cancel, whichever side of the cancel an agent acts on", function()
		ActAsAgent()
		CancelYourTurn()
		ActAsAgent()
		BeginTurn(YOU, false)

		assert.same({}, sent)
		assert.is_true(playing[YOU])
	end)

	it("is ended again after a cancel once you end it again", function()
		CancelYourTurn()
		BeginTurn(YOU, false)
		EndYourTurn()
		ActAsAgent()
		BeginTurn(YOU, false)

		assert.same({ { "EndTurn", YOU } }, sent)
	end)

	it("stays active when no agent has acted, since a unit of yours can need orders", function()
		BeginTurn(YOU, false)

		assert.same({}, sent)
	end)

	it("stays active the second time when an agent acted only before the first", function()
		ActAsAgent()
		BeginTurn(YOU, false)
		BeginTurn(YOU, false)

		assert.same({ { "EndTurn", YOU } }, sent)
		assert.is_true(playing[YOU])
	end)

	it("stays active on your next turn, after a cancel that came too late too", function()
		CancelYourTurn()
		ActAsAgent()
		turn = 6
		BeginTurn(YOU, true)

		assert.same({}, sent)

		EndYourTurn()
		ActAsAgent()
		BeginTurn(YOU, false)

		assert.same({ { "EndTurn", YOU } }, sent)
	end)

	it("stays active in a seat with no mark", function()
		env.PlayerConfigurations[YOU].GetValue = function() end
		ActAsAgent()
		BeginTurn(YOU, false)

		assert.same({}, sent)
	end)
end)

describe("a queued move of yours that ends as an agent acts", function()
	local unit

	before_each(function()
		unit = {
			x = 3,
			moves = 2,
			destination = 7,
			GetID = function()
				return 65536
			end,
			GetX = function(self)
				return self.x
			end,
			GetY = function()
				return 0
			end,
			GetMovesRemaining = function(self)
				return self.moves
			end,
		}
		units = { unit }
		EndYourTurn()
		ActAsAgent()
	end)

	it("keeps your turn active when it stopped short, until you end it again", function()
		unit.destination = nil
		BeginTurn(YOU, false)

		assert.same({}, sent)
		assert.is_true(playing[YOU])

		EndYourTurn()
		ActAsAgent()
		BeginTurn(YOU, false)

		assert.same({ { "EndTurn", YOU } }, sent)
	end)

	it("keeps it active when the move stops after the mod ended your turn again", function()
		BeginTurn(YOU, false)
		ActAsAgent()
		unit.destination = nil
		BeginTurn(YOU, false)

		assert.same({ { "EndTurn", YOU } }, sent)
		assert.is_true(playing[YOU])
	end)

	it("lets your turn end when the unit goes on, has arrived, has no moves left, or is lost", function()
		local cases = {
			function() end,
			function()
				unit.destination, unit.x = nil, 7
			end,
			function()
				unit.x, unit.moves = 3, 0
			end,
			function()
				units = {}
			end,
		}

		for count, change in ipairs(cases) do
			change()
			ActAsAgent()
			BeginTurn(YOU, false)

			assert.equal(count, #sent)
			assert.is_false(playing[YOU])
		end
	end)

	it("counts only in the round you ended", function()
		turn = 6
		BeginTurn(YOU, true)
		unit.destination = nil
		playing[YOU] = false
		ActAsAgent()
		BeginTurn(YOU, false)

		assert.same({ { "EndTurn", YOU } }, sent)
	end)
end)

describe("an action of an agent before your end turn", function()
	it("doesn't end your turn", function()
		ActAsAgent()
		EndYourTurn()
		BeginTurn(YOU, false)

		assert.same({}, sent)
	end)
end)

describe("the turn panel during a switch", function()
	it("acts for the agent in the seat, so your turn is still ended again", function()
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		onEndTurn = function(id)
			if id == AGENT_1 then
				CancelYourTurn()
				Helpers.Fire(env.LuaEvents, "SentientSystemsAgents_EndTurn")
				BeginTurn(YOU, false)
			end
		end
		EndYourTurn()

		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", YOU }, { "EndTurn", AGENT_2 } }, sent)
	end)
end)

describe("a World Congress", function()
	local isInSession

	-- The session opens first, then every turn begins again.
	local function MeetAfter(id)
		onEndTurn = function(endedID)
			if endedID == id and not isInSession then
				isInSession = true
				env.SentientSystems_EndAgentTurns()

				for playerID = YOU, AGENT_2 do
					playing[playerID] = true
					env.SentientSystems_EndTurnAgain(playerID, false)
				end
			end
		end
	end

	before_each(function()
		isInSession = false
		env.Game.GetWorldCongress = function()
			return {
				IsInSession = function()
					return isInSession
				end,
			}
		end
		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		MeetAfter(AGENT_2)
		EndYourTurn()
	end)

	it("gives your seat back with every turn active, so that each player can vote", function()
		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
		assert.same({ [YOU] = true, [AGENT_1] = true, [AGENT_2] = true }, playing)
	end)

	-- The World Congress screen ends your turn, not the turn panel.
	it("keeps your turn ended once you have voted, while the agents vote", function()
		sent = {}
		playing[YOU] = false
		ActAsAgent()
		BeginTurn(YOU, false)

		assert.same({ { "EndTurn", YOU } }, sent)
	end)

	it("ends the agents' turns again once they have voted and yours is over", function()
		sent, switches = {}, {}
		EndYourTurn()

		assert.same({}, switches)

		EndAgentTurn(AGENT_1)
		EndAgentTurn(AGENT_2)
		RunGame()

		assert.same({ AGENT_1, AGENT_2, YOU }, switches)
		assert.same({ { "EndTurn", AGENT_1 }, { "EndTurn", AGENT_2 } }, sent)
	end)
end)
