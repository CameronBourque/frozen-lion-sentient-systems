-- Add production: docs/design/core/mod/actions/unit-jobs.md

-- UnitCommandTypes lacks the building one, so use GameInfo's hashes.
local COMMANDS = {
	"UNITCOMMAND_BUILDING_PRODUCTION",
	"UNITCOMMAND_DISTRICT_PRODUCTION",
	"UNITCOMMAND_WONDER_PRODUCTION",
	"UNITCOMMAND_PROJECT_PRODUCTION",
}

local function GetProducedItem(city)
	local hash = city:GetBuildQueue():GetCurrentProductionTypeHash()

	for _, tableName in ipairs({ "Buildings", "Districts", "Units", "Projects" }) do
		for row in GameInfo[tableName]() do
			if row.Hash == hash then
				return Locale.Lookup(row.Name), hash
			end
		end
	end

	return nil
end

-- The game gives no reasons, so unit, moves, and tile are checked.
local function GetFailure(unit)
	if not SentientSystems_IsBuilder(GameInfo.Units[unit:GetUnitType()]) then
		return "This kind of unit can't add production."
	end

	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	local x, y = unit:GetX(), unit:GetY()
	local city = Cities.GetPlotPurchaseCity(x, y)

	if city == nil then
		return "The unit has to be in a city, or on the tile of a district or wonder that a city is building."
	end

	local cityName = Locale.Lookup(city:GetName())
	local production, hash = GetProducedItem(city)

	if production == nil then
		return cityName .. " is not building anything."
	end

	local plotIndex = city:GetBuildQueue():GetConstructionPlot(hash)

	if plotIndex ~= -1 and plotIndex ~= Map.GetPlot(x, y):GetIndex() then
		local plot = Map.GetPlotByIndex(plotIndex)

		return cityName .. " is building " .. production .. " on the tile (" .. plot:GetX() .. ", " .. plot:GetY() .. "). A unit that can add to it has to stand there."
	end

	return cityName .. " is building " .. production .. ", and this unit can't add production to it."
end

-- At most one command is allowed at a time, with no parameters.
SentientSystems_AddUnitAction("add_production", function(_, unit)
	for _, name in ipairs(COMMANDS) do
		local hash = GameInfo.UnitCommands[name].Hash

		if UnitManager.CanStartCommand(unit, hash, false) then
			UnitManager.RequestCommand(unit, hash)

			return nil
		end
	end

	return GetFailure(unit)
end)
