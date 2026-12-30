-- What a player knows: docs/design/core/mod/state.md#visibility

-- Takes a plot index, or x and y, as the game's own call does.
function SentientSystems_IsTileVisible(playerID, ...)
	return ExposedMembers.SentientSystems.isVisible(playerID, ...)
end

function SentientSystems_IsTileRevealed(playerID, ...)
	return ExposedMembers.SentientSystems.isRevealed(playerID, ...)
end

-- False for the player itself: docs/findings/choices/research.md
function SentientSystems_HasMet(playerID, otherID)
	return Players[playerID]:GetDiplomacy():HasMet(otherID)
end

function SentientSystems_IsKnownPlayer(playerID, otherID)
	return otherID == playerID or SentientSystems_HasMet(playerID, otherID)
end

-- The ID, or nil and true for an unmet player. Below 0 is no player.
function SentientSystems_GetShownPlayer(playerID, otherID)
	if otherID < 0 then
		return nil, nil
	end

	if SentientSystems_IsKnownPlayer(playerID, otherID) then
		return otherID, nil
	end

	return nil, true
end

-- A spy and a trader find nothing, so this asks each city and unit.
local function HasFoundStealthyUnit(playerID, unit)
	local player = Players[playerID]

	for _, owned in ipairs({ player:GetCities(), player:GetUnits() }) do
		for _, seeker in owned:Members() do
			local owner, id = CombatManager.GetBestDefender(seeker:GetComponentID(), unit:GetX(), unit:GetY())

			if owner == unit:GetOwner() and id == unit:GetID() then
				return true
			end
		end
	end

	return false
end

-- For another player's unit: docs/findings/state/stealthy-units.md
function SentientSystems_IsUnitVisible(playerID, unit)
	if GameInfo.Units[unit:GetUnitType()].Spy or not SentientSystems_IsTileVisible(playerID, unit:GetX(), unit:GetY()) then
		return false
	end

	return not unit:HasHiddenVisibility() or HasFoundStealthyUnit(playerID, unit)
end
