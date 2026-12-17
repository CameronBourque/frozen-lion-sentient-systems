-- Religious units: docs/findings/actions/religious-units.md

-- The loose check fails with the tile too, as for a pillage.
local function HasCharges(field)
	return function(row)
		return (row[field] or 0) > 0
	end
end

-- The game gives no reason for a spread or a heal, so need says it.
local function DoReligiousOperation(unit, action, operation, kind, need)
	return SentientSystems_DoOperation(unit, action, operation, {
		kind = kind,
		hint = function()
			return SentientSystems_GetOperationReasons(unit, GameInfo.UnitOperations[operation].Hash) or need
		end,
	})
end

-- The player then picks the name and beliefs in the religion action.
SentientSystems_AddUnitAction("found_religion", function(_, unit)
	return DoReligiousOperation(unit, "found_religion", "UNITOPERATION_FOUND_RELIGION", function(row)
		return row.FoundReligion
	end)
end)

SentientSystems_AddUnitAction("spread_religion", function(_, unit)
	return DoReligiousOperation(unit, "spread_religion", "UNITOPERATION_SPREAD_RELIGION", HasCharges("SpreadCharges"), "It spreads from a city, and needs a religion and a charge left.")
end)

-- Its row says it needs the inquisition.
SentientSystems_AddUnitAction("remove_heresy", function(_, unit)
	return DoReligiousOperation(unit, "remove_heresy", "UNITOPERATION_REMOVE_HERESY", function(row)
		return row.RequiresInquisition
	end, "It removes other religions from a city that follows your religion, and needs a charge left.")
end)

SentientSystems_AddUnitAction("heal_followers", function(_, unit)
	return DoReligiousOperation(unit, "heal_followers", "UNITOPERATION_RELIGIOUS_HEAL", HasCharges("ReligiousHealCharges"), "It needs a wounded religious unit on its tile or next to it, itself included.")
end)

-- The player then picks the belief in the belief action.
SentientSystems_AddUnitAction("evangelize_belief", function(_, unit)
	return DoReligiousOperation(unit, "evangelize_belief", "UNITOPERATION_EVANGELIZE_BELIEF", function(row)
		return row.EvangelizeBelief
	end)
end)

-- An Apostle uses itself up to let its player buy Inquisitors.
SentientSystems_AddUnitAction("launch_inquisition", function(_, unit)
	return DoReligiousOperation(unit, "launch_inquisition", "UNITOPERATION_LAUNCH_INQUISITION", function(row)
		return row.LaunchInquisition
	end)
end)

-- The loose check fails with the tile, so any kind might have a target.
SentientSystems_AddUnitAction("condemn_heretic", function(_, unit)
	return SentientSystems_DoCommand(unit, "condemn_heretic", {
		kind = function()
			return true
		end,
		hint = function()
			local _, results = UnitManager.CanStartCommand(unit, UnitCommandTypes.CONDEMN_HERETIC, false, true)

			return SentientSystems_GetFailureReasons(results, UnitCommandResults.FAILURE_REASONS, " ") or "It needs a religious unit of another religion, owned by a player at war with you, on its tile."
		end,
	})
end)
