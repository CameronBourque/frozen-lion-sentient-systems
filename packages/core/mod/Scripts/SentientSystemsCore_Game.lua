-- Game facts: docs/design/core/mod/game.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")
SentientSystems_Include("SentientSystemsCore_Sessions")

-- Done agents: docs/design/architecture/held-requests.md#agents-that-are-done
function SentientSystems_IsAgentDone(playerID)
	local isTurnDone = ExposedMembers.SentientSystems.isTurnDone

	return isTurnDone ~= nil and isTurnDone(playerID)
end

function SentientSystems_HasTurnToPlay(playerID)
	local player = Players[playerID]

	return player:IsAlive() and player:IsTurnActive() and not SentientSystems_IsAgentDone(playerID)
end

-- The round waits for its answer, though its turn is done.
local function HasSessionToAnswer(playerID)
	return playerID == Game.GetLocalPlayer() and SentientSystems_HasOpenStatement(playerID)
end

-- Whom an MCP client plays: docs/design/core/mod/game.md#player
local function FindPlayer()
	local agentPlayers = ExposedMembers.SentientSystems.agentPlayers

	if agentPlayers == nil then
		local playerID = Game.GetLocalPlayer()

		return playerID >= 0 and playerID or nil
	end

	for _, playerID in ipairs(agentPlayers) do
		if SentientSystems_HasTurnToPlay(playerID) or HasSessionToAnswer(playerID) then
			return playerID
		end
	end

	return nil
end

-- Not GetPlayerName: docs/design/core/mod/game.md#name
local function GetName(playerID)
	local config = PlayerConfigurations[playerID]
	local name = config:GetNickName() or ""

	return name ~= "" and name or Locale.Lookup(config:GetLeaderName())
end

function SentientSystems_GetGame(playerID)
	playerID = playerID or FindPlayer()

	return SentientSystems_EncodeJson({
		turn = Game.GetCurrentGameTurn(),
		player = playerID,
		name = playerID and GetName(playerID),
		checkpoint = ExposedMembers.SentientSystems.getCheckpoint(),
	})
end

function SentientSystems_SetCheckpoint(id)
	local previous = ExposedMembers.SentientSystems.setCheckpoint(id)

	return SentientSystems_EncodeJson({ checkpoint = id, previous = previous })
end
