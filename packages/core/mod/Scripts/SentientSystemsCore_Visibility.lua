-- What a player sees: docs/design/core/mod/state.md#visibility

-- Takes a plot index, or x and y, as the game's own call does.
function SentientSystems_IsTileVisible(playerID, ...)
	return ExposedMembers.SentientSystems.isVisible(playerID, ...)
end

function SentientSystems_IsTileRevealed(playerID, ...)
	return ExposedMembers.SentientSystems.isRevealed(playerID, ...)
end

-- Only the UI state knows: docs/findings/tuner/agent-reads.md#visibility
local function CanHide(unit)
	return unit:HasHiddenVisibility() or GameInfo.Units[unit:GetUnitType()].Spy
end

function SentientSystems_IsUnitVisible(playerID, unit)
	if not SentientSystems_IsTileVisible(playerID, unit:GetX(), unit:GetY()) then
		return false
	end

	return not CanHide(unit) or PlayersVisibility[playerID]:IsUnitVisible(unit)
end
