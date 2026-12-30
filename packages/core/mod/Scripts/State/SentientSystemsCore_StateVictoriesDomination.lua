-- Domination victory: docs/findings/state/victories/README.md

SentientSystems_Include("SentientSystemsCore_Victories")

-- An unmet owner counts with no ID, as the tab shows a question mark.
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

			if SentientSystems_IsKnownPlayer(player:GetID(), owner) then
				captured[#captured + 1] = owner
			end
		end
	end

	details.capturedCapitals = #captured > 0 and captured or nil

	return details
end
