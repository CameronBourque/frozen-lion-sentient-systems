-- Great person orders: docs/design/core/mod/actions/units.md

local function IsGreatPerson(unit)
	local person = unit:GetGreatPerson()

	return person ~= nil and GameInfo.GreatPersonClasses[person:GetClass()] ~= nil
end

-- As UnitPanel.lua; the real check names what the unit needs.
local function DoGreatPersonCommand(unit, action, commandType)
	local hash = GameInfo.UnitCommands[commandType].Hash
	local canStart, results = UnitManager.CanStartCommand(unit, hash, false, true)

	if canStart then
		UnitManager.RequestCommand(unit, hash)

		return nil
	end

	return SentientSystems_GetOrderFailure(unit, action, IsGreatPerson(unit), function()
		return SentientSystems_GetFailureReasons(results, UnitCommandResults.FAILURE_REASONS, " ")
	end)
end

-- A great engineer's production on a wonder is an activate.
SentientSystems_AddUnitAction("activate", function(_, unit)
	return DoGreatPersonCommand(unit, "activate", "UNITCOMMAND_ACTIVATE_GREAT_PERSON")
end)

SentientSystems_AddUnitAction("harvest_wonder", function(_, unit)
	return DoGreatPersonCommand(unit, "harvest_wonder", "UNITCOMMAND_HARVEST_WONDER")
end)
