-- Gameplay script: docs/design/core/mod/README.md#gameplay-script

-- Takes a plot index, or x and y, as the game's own call does.
local function IsVisible(playerID, ...)
	return PlayersVisibility[playerID]:IsVisible(...)
end

local function IsRevealed(playerID, ...)
	return PlayersVisibility[playerID]:IsRevealed(...)
end

-- New on each load, so no list stays: docs/design/architecture/agent-players.md
ExposedMembers.SentientSystems = { isRevealed = IsRevealed, isVisible = IsVisible }
