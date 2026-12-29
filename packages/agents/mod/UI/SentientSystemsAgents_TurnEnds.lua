-- Turn ends: docs/design/agents/turn-loop/turn-ends.md

SentientSystems_Include("SentientSystemsAgents_HeldRequests")
SentientSystems_Include("SentientSystemsAgents_Seats")

-- Your seat, only while the switches go on.
local yourID = nil

-- The seat of the last switch, only while the switches go on.
local seatID = nil

-- The game changes the local player later: docs/findings/tuner/human-seats.md
local isSwitching = false

-- Your turn, begun again while the switches go on.
local hasYourTurnBegunAgain = false

local function IsPlaying(playerID)
	local player = Players[playerID]

	return player:IsAlive() and player:IsTurnActive()
end

-- Nil while a person or an agent that isn't done still plays.
local function FindAgentToEnd()
	local agents, people = SentientSystems_GetMarkedSeats()
	local found = nil

	for _, playerID in ipairs(people) do
		if IsPlaying(playerID) then
			return nil
		end
	end

	for _, playerID in ipairs(agents) do
		if IsPlaying(playerID) then
			if not SentientSystems_IsTurnDone(playerID) then
				return nil
			end

			found = found or playerID
		end
	end

	return found
end

local function StartSwitch(playerID)
	seatID = playerID
	isSwitching = true
	SentientSystems_SwitchSeat(playerID)
end

function SentientSystems_EndAgentTurns()
	-- The agent in the seat has its end turn on the way.
	if isSwitching or (seatID ~= nil and IsPlaying(seatID)) then
		return
	end

	local agentID = FindAgentToEnd()

	if agentID ~= nil then
		yourID = yourID or Game.GetLocalPlayer()
		StartSwitch(agentID)
	elseif yourID ~= nil then
		StartSwitch(yourID)
	end
end

function SentientSystems_FinishSwitch(playerID)
	if not isSwitching or playerID ~= seatID then
		return
	end

	isSwitching = false

	if playerID == yourID then
		if hasYourTurnBegunAgain and IsPlaying(playerID) then
			SentientSystems_SendEndTurn(playerID)
		end

		yourID, seatID, hasYourTurnBegunAgain = nil, nil, false
	elseif IsPlaying(playerID) then
		SentientSystems_SendHeldRequests(playerID)
		SentientSystems_SendEndTurn(playerID)
	end

	SentientSystems_EndAgentTurns()
end

-- A second end turn can skip a turn: docs/findings/actions/end-turn.md
function SentientSystems_EndTurnAgain(playerID, isFirstTime)
	if seatID == nil then
		return
	end

	if playerID == yourID then
		hasYourTurnBegunAgain = isFirstTime == false
	elseif playerID == seatID and not isSwitching and isFirstTime == false then
		SentientSystems_SendEndTurn(playerID)
	end
end

-- An end turn held after yours fires no game event, so it starts the switches.
function SentientSystems_HoldForAgent(name, playerID, ...)
	SentientSystems_KeepHeldRequest(name, playerID, ...)

	if name == "EndTurn" then
		SentientSystems_EndAgentTurns()
	end
end
