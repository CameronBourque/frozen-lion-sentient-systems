-- Moves that stop short: docs/design/agents/turn-loop/turn-ends.md#your-turn

-- By unit ID, the plot index each of your units was going to.
local destinations = {}

function SentientSystems_KeepQueuedMoves(playerID)
	destinations = {}

	for _, unit in Players[playerID]:GetUnits():Members() do
		destinations[unit:GetID()] = UnitManager.GetQueuedDestination(unit)
	end
end

function SentientSystems_ForgetQueuedMoves()
	destinations = {}
end

-- The game drops a broken move: docs/findings/tuner/turns/reopened-turns.md
local function HasStoppedShort(unit)
	local destination = destinations[unit:GetID()]

	return destination ~= nil
		and UnitManager.GetQueuedDestination(unit) == nil
		and Map.GetPlot(unit:GetX(), unit:GetY()):GetIndex() ~= destination
		and unit:GetMovesRemaining() > 0
end

function SentientSystems_HasMoveStoppedShort(playerID)
	for _, unit in Players[playerID]:GetUnits():Members() do
		if HasStoppedShort(unit) then
			return true
		end
	end

	return false
end
