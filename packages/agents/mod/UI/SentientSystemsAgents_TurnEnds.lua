-- Turn ends: docs/design/agents/turn-loop/turn-ends.md

SentientSystems_Include("SentientSystemsAgents_Camera")
SentientSystems_Include("SentientSystemsAgents_HeldRequests")
SentientSystems_Include("SentientSystemsAgents_QueuedMoves")
SentientSystems_Include("SentientSystemsAgents_Seats")
SentientSystems_Include("SentientSystemsAgents_WaitingRequests")

-- Your seat, only while the switches go on.
local yourID = nil

-- The seat of the last switch, only while the switches go on.
local seatID = nil

-- The game changes the local player later: docs/findings/tuner/human-seats.md
local isSwitching = false

-- The end turn of the agent in the seat.
local isEndTurnSent = false

-- Your turn, begun again while the switches go on.
local hasYourTurnBegunAgain = false

-- By player ID, the last round the player's turn began in.
local begunRounds = {}

-- Since your last end turn, so an earlier action never ends your turn.
local hasAgentActed = false

-- Your cancel, until your turn begins again.
local hasCancelled = false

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

local function IsEnding(playerID)
	return IsPlaying(playerID) and SentientSystems_IsTurnDone(playerID)
end

-- Only this turn begins again: docs/findings/tuner/turns/early-turn-end.md
local function IsYou(playerID)
	if playerID ~= (yourID or Game.GetLocalPlayer()) then
		return false
	end

	local _, people = SentientSystems_GetMarkedSeats()

	for _, personID in ipairs(people) do
		if personID == playerID then
			return true
		end
	end

	return false
end

local function StartSwitch(playerID)
	seatID = playerID
	isSwitching = true
	isEndTurnSent = false
	SentientSystems_HoldCamera()
	SentientSystems_SwitchSeat(playerID, yourID)
end

-- What waits for the agent comes before what it sends.
local function EndSeatedTurn()
	if isEndTurnSent or SentientSystems_AnswerRequests(seatID) then
		return
	end

	isEndTurnSent = true
	SentientSystems_SendHeldRequests(seatID)
	SentientSystems_SendEndTurn(seatID)
end

function SentientSystems_EndAgentTurns()
	if isSwitching then
		return
	end

	if seatID ~= nil and IsEnding(seatID) then
		EndSeatedTurn()

		return
	end

	local agentID = FindAgentToEnd()

	if agentID ~= nil then
		if yourID == nil then
			yourID = Game.GetLocalPlayer()
		end

		StartSwitch(agentID)
	elseif yourID ~= nil then
		StartSwitch(yourID)
	end
end

local function EndYourTurnAgain(playerID)
	SentientSystems_SendEndTurn(playerID)
	hasAgentActed = false
end

function SentientSystems_FinishSwitch(playerID)
	if not isSwitching or playerID ~= seatID then
		return
	end

	isSwitching = false
	-- Before the next switch, which holds it again.
	SentientSystems_ReturnCamera()

	if playerID == yourID then
		if hasYourTurnBegunAgain and IsPlaying(playerID) then
			EndYourTurnAgain(playerID)
		end

		yourID, seatID, hasYourTurnBegunAgain = nil, nil, false
	end

	SentientSystems_EndAgentTurns()
end

local function HandleYourTurn(playerID, hasBegunAgain)
	if not hasBegunAgain then
		SentientSystems_ForgetQueuedMoves()
	end

	local mustEnd = hasBegunAgain and hasAgentActed and not hasCancelled and not SentientSystems_HasMoveStoppedShort(playerID)

	hasCancelled = false

	if mustEnd and seatID == nil then
		EndYourTurnAgain(playerID)
	else
		hasYourTurnBegunAgain = mustEnd
	end
end

-- A second end turn can skip a turn: docs/findings/actions/end-turn.md
function SentientSystems_EndTurnAgain(playerID, isFirstTime)
	local round = SentientSystems_GetRound()
	local hasBegunAgain = isFirstTime == false and begunRounds[playerID] == round

	begunRounds[playerID] = round

	if IsYou(playerID) then
		HandleYourTurn(playerID, hasBegunAgain)
	elseif playerID == seatID and isEndTurnSent and isFirstTime == false and SentientSystems_IsTurnDone(playerID) then
		SentientSystems_SendEndTurn(playerID)
	end
end

-- During the switches, the panel acts for the agent in the seat.
function SentientSystems_NoteYourEndTurn()
	if seatID == nil then
		local playerID = Game.GetLocalPlayer()

		begunRounds[playerID] = SentientSystems_GetRound()
		hasAgentActed, hasCancelled = false, false
		SentientSystems_KeepQueuedMoves(playerID)
	end
end

function SentientSystems_NoteYourCancel()
	hasCancelled = seatID == nil
end

-- Core calls it before each action, and an action can begin your turn again.
function SentientSystems_NoteAction()
	hasAgentActed = true
end

-- An end turn held after yours fires no game event, so it starts the switches.
function SentientSystems_HoldForAgent(name, playerID, ...)
	SentientSystems_KeepHeldRequest(name, playerID, ...)

	if name == "EndTurn" then
		SentientSystems_EndAgentTurns()
	end
end
