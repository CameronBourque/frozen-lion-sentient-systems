-- Artifacts: docs/design/core/mod/actions/great-works.md

SentientSystems_Include("SentientSystemsCore_Artifacts")

-- The game takes a player not offered, so check as OnOpen does.
local function GetArtifactFailure(pending, artifactPlayer)
	if pending == nil then
		return "You have no artifact to choose. The artifacts choice lists one once an archaeologist digs."
	end

	if not SentientSystems_Contains(pending.players, artifactPlayer) then
		return "Player " .. tostring(artifactPlayer) .. " isn't one of this artifact's players. Use a player from the artifacts choice."
	end

	return nil
end

local function ChooseArtifact(playerID, artifactPlayer)
	local pending = SentientSystems_GetNextArtifact(SentientSystems_GetPlayer(playerID))
	local failure = GetArtifactFailure(pending, artifactPlayer)

	if failure ~= nil then
		return failure
	end

	-- Both buttons send the player they name, as OnButton1.
	UI.RequestPlayerOperation(playerID, PlayerOperations.CHOOSE_ARTIFACT_PLAYER, { [PlayerOperations.PARAM_PLAYER_ONE] = artifactPlayer })

	return nil
end

function SentientSystems_ChooseArtifact(playerID, artifactPlayer)
	return SentientSystems_RunAction("ChooseArtifact", ChooseArtifact, playerID, artifactPlayer)
end
