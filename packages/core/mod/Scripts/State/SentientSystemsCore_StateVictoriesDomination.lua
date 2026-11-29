-- The domination part of the victories section, as the Domination tab of
-- World Rankings shows it. Shape: bridge/src/state/victories.ts.

SentientSystems_Include("SentientSystemsCore_Victories")

-- Returns the domination keys of a player's entry, none for a player with no
-- capital, whom the tab leaves out. An owner that the viewing player has not
-- met is counted but has no ID, as the tab shows only a question mark.
function SentientSystems_GetDominationDetails(player, other)
	if other:GetCities():GetCapitalCity() == nil then
		return {}
	end

	local id = other:GetID()
	local details = { hasOriginalCapital = false, capitalsCaptured = 0 }
	local captured = {}

	for _, owner in ipairs(SentientSystems_GetHeldCapitalOwners(other)) do
		if owner == id then
			details.hasOriginalCapital = true
		else
			details.capitalsCaptured = details.capitalsCaptured + 1

			if SentientSystems_IsKnownPlayer(player, owner) then
				captured[#captured + 1] = owner
			end
		end
	end

	details.capturedCapitals = #captured > 0 and captured or nil

	return details
end
