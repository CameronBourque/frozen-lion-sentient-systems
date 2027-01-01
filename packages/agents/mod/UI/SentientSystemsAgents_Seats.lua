-- Local seat: docs/design/agents/turn-loop/turn-ends.md#the-local-seat

-- The lobby's marks: docs/design/agents/slot-type/agent-option.md
local AGENT_MARK = "SENTIENT_SYSTEMS_AGENT"
local HUMAN_MARK = "SENTIENT_SYSTEMS_HUMAN"

local function IsMarked(playerID, mark)
	return PlayerConfigurations[playerID]:GetValue(mark) == true
end

-- Defeated players count too, so a load keeps them on the list.
function SentientSystems_GetMarkedSeats()
	local agents, people = {}, {}

	for _, playerID in ipairs(GameConfiguration.GetParticipatingPlayerIDs()) do
		if IsMarked(playerID, AGENT_MARK) then
			agents[#agents + 1] = playerID
		elseif IsMarked(playerID, HUMAN_MARK) then
			people[#people + 1] = playerID
		end
	end

	return agents, people
end

-- Ordinary games have no marks: docs/design/agents/dll/hooks.md#when-they-act
function SentientSystems_IsLocalGame()
	local agents, people = SentientSystems_GetMarkedSeats()

	return #agents + #people > 0 and not GameConfiguration.IsAnyMultiplayer()
end

-- A lost seat goes to the native AI: docs/findings/tuner/human-seats.md
local function KeepHumanSeats(playerIDs, localPlayerID)
	for _, playerID in ipairs(playerIDs) do
		if playerID ~= localPlayerID and Players[playerID]:IsAlive() then
			PlayerConfigurations[playerID]:SetSlotStatus(SlotStatus.SS_TAKEN)
			Network.BroadcastPlayerInfo(playerID)
		end
	end
end

-- At each load: docs/design/agents/turn-loop/turn-ends.md
function SentientSystems_MakeSeatsHuman()
	local agents, people = SentientSystems_GetMarkedSeats()
	local localPlayerID = Game.GetLocalPlayer()

	KeepHumanSeats(agents, localPlayerID)
	KeepHumanSeats(people, localPlayerID)
end

function SentientSystems_SwitchSeat(playerID, viewerID)
	-- Read first, so an error can't come between the switch and the seats.
	local agents, people = SentientSystems_GetMarkedSeats()

	ExposedMembers.SentientSystemsAgents.moveSeat(playerID, viewerID)
	KeepHumanSeats(agents, playerID)
	KeepHumanSeats(people, playerID)
end
