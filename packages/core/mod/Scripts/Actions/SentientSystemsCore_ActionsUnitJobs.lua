-- Builder jobs: docs/design/core/mod/actions/unit-jobs.md

local function GetPlot(unit)
	return Map.GetPlot(unit:GetX(), unit:GetY())
end

-- Only the Military Engineer builds routes; a builder never does.
local function BuildsRoutes(row)
	for route in GameInfo.Route_ValidBuildUnits() do
		if route.UnitType == row.UnitType then
			return true
		end
	end

	return false
end

local function HasTech(playerID, techType)
	return Players[playerID]:GetTechs():HasTech(GameInfo.Technologies[techType].Index)
end

local function GetTechName(techType)
	return Locale.Lookup(GameInfo.Technologies[techType].Name)
end

local function FindHarvest(resourceType)
	for row in GameInfo.Resource_Harvests() do
		if row.ResourceType == resourceType then
			return row
		end
	end

	return nil
end

-- Most jobs give none, but a repair gives one for a drought.
function SentientSystems_GetOperationReasons(unit, hash)
	local _, results = UnitManager.CanStartOperation(unit, hash, nil, false, OperationResultsTypes.ALL)

	return SentientSystems_GetFailureReasons(results, UnitOperationResults.FAILURE_REASONS, " ")
end

-- Removing a feature and harvesting use a build charge.
local function GetUnitHint(unit, usesCharge)
	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	if usesCharge and unit:GetBuildCharges() <= 0 then
		return "The unit has no build charges left."
	end

	return nil
end

-- The game builds the best route, and a tile with it needs no more.
local function GetBuildRoadHint(unit)
	local plot = GetPlot(unit)
	local reason = GetUnitHint(unit, false)

	if reason ~= nil then
		return reason
	end

	if plot:IsWater() then
		return "A road can't be built on water."
	end

	local route = plot:GetRouteType()

	if route ~= -1 and not plot:IsRoutePillaged() then
		return "The tile has " .. Locale.Lookup(GameInfo.Routes[route].Name) .. ", and the unit can't build a better route."
	end

	return nil
end

-- Needs a tech, an empty tile, and a tile in the player's borders.
local function GetRemoveFeatureHint(unit)
	local playerID = unit:GetOwner()
	local plot = GetPlot(unit)
	local reason = GetUnitHint(unit, true)

	if reason ~= nil then
		return reason
	end

	local feature = plot:GetFeatureType()

	if feature == -1 then
		return "There is no feature on the tile."
	end

	local row = GameInfo.Features[feature]
	local name = Locale.Lookup(row.Name)

	if not row.Removable then
		return name .. " can't be removed."
	end

	if row.RemoveTech ~= nil and not HasTech(playerID, row.RemoveTech) then
		return "Removing " .. name .. " needs " .. GetTechName(row.RemoveTech) .. "."
	end

	if plot:GetImprovementType() ~= -1 then
		return "Remove the improvement first."
	end

	if plot:GetOwner() == -1 then
		return "The tile is outside your borders."
	end

	if plot:GetOwner() ~= playerID then
		return "Another player owns the tile."
	end

	return nil
end

-- A resource the player can't see yet doesn't count.
local function GetHarvestHint(unit)
	local playerID = unit:GetOwner()
	local plot = GetPlot(unit)
	local reason = GetUnitHint(unit, true)

	if reason ~= nil then
		return reason
	end

	local row = GameInfo.Resources[plot:GetResourceType()]

	if row == nil or not Players[playerID]:GetResources():IsResourceVisible(plot:GetResourceTypeHash()) then
		return "There is no resource on the tile."
	end

	local name = Locale.Lookup(row.Name)
	local harvest = FindHarvest(row.ResourceType)

	if harvest == nil then
		return name .. " can't be harvested."
	end

	if harvest.PrereqTech ~= nil and not HasTech(playerID, harvest.PrereqTech) then
		return "Harvesting " .. name .. " needs " .. GetTechName(harvest.PrereqTech) .. "."
	end

	if plot:GetImprovementType() ~= -1 then
		return "Remove the improvement first."
	end

	return nil
end

local function GetRemoveImprovementHint(unit)
	local reason = GetUnitHint(unit, false)

	if reason ~= nil then
		return reason
	end

	if GetPlot(unit):GetImprovementType() == -1 then
		return "There is no improvement on the tile."
	end

	return nil
end

-- The improvement's when it is pillaged, and the route's otherwise.
local function GetRepairOperation(unit)
	local plot = GetPlot(unit)
	local improvement = plot:GetImprovementType() ~= -1 and plot:IsImprovementPillaged()

	if not improvement and plot:IsRoutePillaged() then
		return "UNITOPERATION_REPAIR_ROUTE"
	end

	return "UNITOPERATION_REPAIR"
end

-- The game gives a reason of its own for a drought.
local function GetRepairHint(unit)
	local plot = GetPlot(unit)
	local reason = GetUnitHint(unit, false)

	if reason ~= nil then
		return reason
	end

	local pillaged = plot:IsRoutePillaged() or (plot:GetImprovementType() ~= -1 and plot:IsImprovementPillaged())

	if not pillaged then
		return "Nothing on the tile is pillaged."
	end

	return SentientSystems_GetOperationReasons(unit, GameInfo.UnitOperations[GetRepairOperation(unit)].Hash)
end

-- Takes a build charge, per the Civilopedia's Nuclear Contamination.
local function GetClearFalloutHint(unit)
	local reason = GetUnitHint(unit, true)

	if reason ~= nil then
		return reason
	end

	if Game.GetFalloutManager():GetFalloutTurnsRemaining(GetPlot(unit):GetIndex()) <= 0 then
		return "There is no fallout on the tile."
	end

	return SentientSystems_GetOperationReasons(unit, GameInfo.UnitOperations["UNITOPERATION_CLEAR_CONTAMINATION"].Hash)
end

SentientSystems_AddUnitAction("build_road", function(_, unit, _, _, type)
	local operation = GameInfo.UnitOperations["UNITOPERATION_BUILD_ROUTE"]

	if type ~= nil then
		local _, results = UnitManager.CanStartOperation(unit, operation.Hash, nil, false, OperationResultsTypes.ALL)
		local route = results and results[UnitOperationResults.ROUTE_TYPE]

		if route ~= nil and route ~= type then
			return "The unit would build " .. route .. ", not " .. tostring(type) .. "."
		end
	end

	return SentientSystems_DoOperation(unit, "build_road", "UNITOPERATION_BUILD_ROUTE", {
		kind = BuildsRoutes,
		hint = GetBuildRoadHint,
	})
end)

SentientSystems_AddUnitAction("remove_feature", function(_, unit)
	return SentientSystems_DoOperation(unit, "remove_feature", "UNITOPERATION_REMOVE_FEATURE", {
		kind = SentientSystems_IsBuilder,
		hint = GetRemoveFeatureHint,
	})
end)

SentientSystems_AddUnitAction("harvest", function(_, unit)
	return SentientSystems_DoOperation(unit, "harvest", "UNITOPERATION_HARVEST_RESOURCE", {
		kind = SentientSystems_IsBuilder,
		hint = GetHarvestHint,
	})
end)

SentientSystems_AddUnitAction("repair", function(_, unit)
	return SentientSystems_DoOperation(unit, "repair", GetRepairOperation(unit), {
		kind = SentientSystems_IsBuilder,
		hint = GetRepairHint,
	})
end)

SentientSystems_AddUnitAction("remove_improvement", function(_, unit)
	return SentientSystems_DoOperation(unit, "remove_improvement", "UNITOPERATION_REMOVE_IMPROVEMENT", {
		kind = SentientSystems_IsBuilder,
		hint = GetRemoveImprovementHint,
	})
end)

SentientSystems_AddUnitAction("clear_fallout", function(_, unit)
	return SentientSystems_DoOperation(unit, "clear_fallout", "UNITOPERATION_CLEAR_CONTAMINATION", {
		kind = SentientSystems_IsBuilder,
		hint = GetClearFalloutHint,
	})
end)
