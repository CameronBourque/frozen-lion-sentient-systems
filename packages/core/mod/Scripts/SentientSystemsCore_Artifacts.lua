-- Artifact rules, as ChooseArtifact.lua: docs/findings/choices/artifacts.md

include("SentientSystemsCore_Common")

-- A village, a barbarian camp, and a heroic relic come from one player.
local SITES = {
	[0] = { key = "LOC_CHOOSE_ARTIFACT_EXPLANATION_NO_TYPE", choice = true },
	[1] = { key = "LOC_CHOOSE_ARTIFACT_EXPLANATION_GOODY_HUT" },
	[2] = { key = "LOC_CHOOSE_ARTIFACT_EXPLANATION_BARBARIAN_CAMP" },
	[3] = { key = "LOC_CHOOSE_ARTIFACT_EXPLANATION_BATTLE_FOUGHT", choice = true },
	[4] = { key = "LOC_CHOOSE_ARTIFACT_EXPLANATION_SHIP_SUNK", choice = true },
	[5] = { key = "LOC_CHOOSE_ARTIFACT_EXPLANATION_HEROIC_RELIC" },
}

-- Read only while the blocker is up: docs/findings/choices/spies.md
function SentientSystems_GetNextArtifact(player)
	if not SentientSystems_HasBlocker(player:GetID(), "ENDTURN_BLOCKING_ARTIFACT") then
		return nil
	end

	local archaeologist = player:GetUnits():GetNextExtractingArchaeologist()
	local artifact = archaeologist and Game.GetArtifactByIndex(archaeologist:GetArchaeology():GetArtifactIndex())

	if artifact == nil then
		return nil
	end

	local site = SITES[artifact.Type] or SITES[0]
	local players = { artifact.ActingPlayerID }

	if site.choice then
		players[2] = artifact.TargetPlayerID
	end

	return { archaeologist = archaeologist, artifact = artifact, key = site.key, players = players }
end
