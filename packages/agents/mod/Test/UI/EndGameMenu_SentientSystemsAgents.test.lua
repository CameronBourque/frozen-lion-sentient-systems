local Game = require("Game")

local YOU, FRIEND, AGENT, NATIVE_AI = 0, 1, 2, 3
local DEFEAT, EVENT = 5, 77

local env
local seatID
local alive
local marks
local shown

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

local function GetSeat()
	return seatID
end

before_each(function()
	env = Game.new()
	seatID, shown = YOU, {}
	alive = { [YOU] = true, [FRIEND] = true, [AGENT] = true, [NATIVE_AI] = true }
	marks = { [YOU] = "SENTIENT_SYSTEMS_HUMAN", [AGENT] = "SENTIENT_SYSTEMS_AGENT" }
	env.ExposedMembers = { SentientSystemsAgents = { viewerID = YOU } }
	env.Game = { GetLocalPlayer = GetSeat, GetLocalObserver = GetSeat }
	env.GameConfiguration = {
		GetParticipatingPlayerIDs = function()
			return { YOU, FRIEND, AGENT, NATIVE_AI }
		end,
	}
	env.Players, env.PlayerConfigurations = {}, {}

	for playerID = YOU, NATIVE_AI do
		env.Players[playerID] = {
			IsAlive = function()
				return alive[playerID]
			end,
		}
		env.PlayerConfigurations[playerID] = {
			GetValue = function(_, mark)
				return marks[playerID] == mark or nil
			end,
		}
	end

	-- As the game's script does outside hotseat.
	function env.OnPlayerDefeat(playerID, defeat, eventID)
		if env.Game.GetLocalPlayer() == playerID then
			shown[#shown + 1] = { playerID, defeat, eventID }
		end
	end

	Game.run(env, "UI/EndGameMenu_SentientSystemsAgents.lua")
end)

local function Defeat(playerID)
	alive[playerID] = false
	env.OnPlayerDefeat(playerID, DEFEAT, EVENT)
end

describe("the game over screen", function()
	it("stays down when an agent is defeated, also in its seat", function()
		Defeat(AGENT)
		seatID = AGENT
		Defeat(AGENT)

		assert.same({}, shown)
	end)

	it("stays down when a native AI is defeated", function()
		Defeat(NATIVE_AI)

		assert.same({}, shown)
	end)

	it("shows your defeat, also while an agent has the seat", function()
		Defeat(YOU)
		seatID = AGENT
		Defeat(YOU)

		assert.same({ { YOU, DEFEAT, EVENT }, { YOU, DEFEAT, EVENT } }, shown)
	end)

	it("shows your defeat when the game still counts you as alive", function()
		env.OnPlayerDefeat(YOU, DEFEAT, EVENT)

		assert.same({ { YOU, DEFEAT, EVENT } }, shown)
	end)

	it("waits for the last person, and then shows the viewer's side", function()
		marks[FRIEND] = "SENTIENT_SYSTEMS_HUMAN"
		Defeat(YOU)

		assert.same({}, shown)

		Defeat(FRIEND)

		assert.same({ { YOU, DEFEAT, EVENT } }, shown)
	end)

	it("reads the viewer for a win, while an agent has the seat", function()
		seatID = AGENT

		assert.equal(YOU, env.Game.GetLocalPlayer())
		assert.equal(YOU, env.Game.GetLocalObserver())
	end)
end)
