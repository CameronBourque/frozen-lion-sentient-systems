-- Gameplay script: docs/design/core/mod/README.md#gameplay-script

-- Takes a plot index, or x and y, as the game's own call does.
local function IsVisible(playerID, ...)
	return PlayersVisibility[playerID]:IsVisible(...)
end

local function IsRevealed(playerID, ...)
	return PlayersVisibility[playerID]:IsRevealed(...)
end

-- The UI state sees a new war late, and this state at once.
local function IsAtWar(playerID, otherID)
	return Players[playerID]:GetDiplomacy():IsAtWarWith(otherID)
end

-- Checks no rules, and only a gameplay state has the call.
local function DeclareWar(playerID, otherID, warType)
	Players[playerID]:GetDiplomacy():DeclareWarOn(otherID, warType, true)
end

-- Checkpoint ID: docs/design/core/mod/game.md#checkpoint-id
local CHECKPOINT_KEY = "SENTIENT_SYSTEMS_CHECKPOINT"

local function GetCheckpoint()
	return Game:GetProperty(CHECKPOINT_KEY)
end

local function SetCheckpoint(id)
	Game:SetProperty(CHECKPOINT_KEY, id)
end

local SNAPSHOT_KEY = "SENTIENT_SYSTEMS_SNAPSHOT"

local function GetSnapshot()
	return Game:GetProperty(SNAPSHOT_KEY)
end

local function SetSnapshot(id)
	Game:SetProperty(SNAPSHOT_KEY, id)
end

-- New on each load, so no list stays: docs/design/architecture/agent-players.md
ExposedMembers.SentientSystems = {
	declareWar = DeclareWar,
	getCheckpoint = GetCheckpoint,
	getSnapshot = GetSnapshot,
	isAtWar = IsAtWar,
	isRevealed = IsRevealed,
	isVisible = IsVisible,
	setCheckpoint = SetCheckpoint,
	setSnapshot = SetSnapshot,
}
