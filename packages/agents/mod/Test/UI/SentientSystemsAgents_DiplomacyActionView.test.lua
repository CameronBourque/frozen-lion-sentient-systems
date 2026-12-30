local Game = require("Game")

local YOU, AGENT, RIVAL = 0, 1, 2
local SEAT_HANDLERS = { "OnDiplomacyStatement", "OnLocalPlayerTurnBegin", "OnLocalPlayerTurnEnd" }

local env
local seatID
local calls

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

local function GetSeat()
	return seatID
end

local function Note(name)
	return function(...)
		calls[#calls + 1] = { name, ... }
	end
end

before_each(function()
	env = Game.new()
	seatID, calls = YOU, {}
	env.ExposedMembers = { SentientSystemsAgents = { viewerID = YOU } }
	env.Game = { GetLocalPlayer = GetSeat, GetLocalObserver = GetSeat }

	function env.IsExpansion2Active()
		return true
	end

	local include = env.include

	function env.include(name)
		if name:find("^SentientSystems") then
			include(name)
		elseif name:find("^DiplomacyActionView") then
			for _, handler in ipairs(SEAT_HANDLERS) do
				env[handler] = Note(handler)
			end

			env.OnDiplomacySessionClosed = Note("OnDiplomacySessionClosed")
		end
	end

	Game.run(env, "UI/SentientSystemsAgents_DiplomacyActionView.lua")
end)

describe("the leader screen", function()
	it("opens for a statement in your own seat, and follows your turn", function()
		env.OnDiplomacyStatement(RIVAL, YOU, "deal")
		env.OnLocalPlayerTurnEnd()
		env.OnLocalPlayerTurnBegin()

		assert.same({ { "OnDiplomacyStatement", RIVAL, YOU, "deal" }, { "OnLocalPlayerTurnEnd" }, { "OnLocalPlayerTurnBegin" } }, calls)
	end)

	it("ignores an agent's statements and turn while it has the seat, also one to you", function()
		seatID = AGENT
		env.OnDiplomacyStatement(RIVAL, AGENT, "warning")
		env.OnDiplomacyStatement(AGENT, YOU, "deal")
		env.OnLocalPlayerTurnBegin()
		env.OnLocalPlayerTurnEnd()

		assert.same({}, calls)
	end)

	it("still hears of a closed session, so that it forgets yours", function()
		seatID = AGENT
		env.OnDiplomacySessionClosed(7)

		assert.same({ { "OnDiplomacySessionClosed", 7 } }, calls)
	end)

	it("reads you while an agent has the seat", function()
		seatID = AGENT

		assert.equal(YOU, env.Game.GetLocalPlayer())
		assert.equal(YOU, env.Game.GetLocalObserver())
	end)
end)
