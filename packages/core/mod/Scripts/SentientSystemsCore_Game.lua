-- Game facts: docs/design/core/mod/game.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")

-- Agents that are done: docs/design/architecture.md#agents-that-are-done
function SentientSystems_IsAgentDone(playerID)
	local isTurnDone = ExposedMembers.SentientSystems.isTurnDone

	return isTurnDone ~= nil and isTurnDone(playerID)
end

local function HasTurnToPlay(playerID)
	local player = Players[playerID]

	return player:IsAlive() and player:IsTurnActive() and not SentientSystems_IsAgentDone(playerID)
end

-- Whom an MCP client plays: docs/design/core/mod/game.md#player
local function FindPlayer()
	local agentPlayers = ExposedMembers.SentientSystems.agentPlayers

	if agentPlayers == nil then
		local playerID = Game.GetLocalPlayer()

		return playerID >= 0 and playerID or nil
	end

	for _, playerID in ipairs(agentPlayers) do
		if HasTurnToPlay(playerID) then
			return playerID
		end
	end

	return nil
end

function SentientSystems_GetGame()
	return SentientSystems_EncodeJson({
		turn = Game.GetCurrentGameTurn(),
		player = FindPlayer(),
	})
end
