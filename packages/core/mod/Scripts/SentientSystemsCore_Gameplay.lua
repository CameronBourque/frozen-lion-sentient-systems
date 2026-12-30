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

-- New on each load, so no list stays: docs/design/architecture/agent-players.md
ExposedMembers.SentientSystems = {
	declareWar = DeclareWar,
	isAtWar = IsAtWar,
	isRevealed = IsRevealed,
	isVisible = IsVisible,
}
