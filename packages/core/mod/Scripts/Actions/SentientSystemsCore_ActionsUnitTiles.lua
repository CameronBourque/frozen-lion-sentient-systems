-- Tile orders: docs/findings/actions/unit-orders/tile-orders.md

-- A city on a revealed tile shows its banner, so the player knows it.
local function KnowsTile(playerID, x, y)
	return PlayersVisibility[playerID]:IsRevealed(x, y)
end

local function FindCityInRange(playerID, x, y)
	for _, player in ipairs(PlayerManager.GetAlive()) do
		for _, city in player:GetCities():Members() do
			local near = Map.GetPlotDistance(x, y, city:GetX(), city:GetY()) <= GlobalParameters.CITY_MIN_RANGE

			if near and KnowsTile(playerID, city:GetX(), city:GetY()) then
				return Locale.Lookup(city:GetName())
			end
		end
	end

	return nil
end

-- The game gives no reasons for the check.
local function GetFoundCityHint(unit)
	local playerID = unit:GetOwner()
	local plot = Map.GetPlot(unit:GetX(), unit:GetY())
	local owner = plot:GetOwner()

	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	if plot:IsWater() or plot:IsImpassable() then
		return "A city can't be founded on water or an impassable tile."
	end

	if owner ~= -1 and owner ~= playerID then
		return "Another player owns the tile."
	end

	local city = FindCityInRange(playerID, unit:GetX(), unit:GetY())

	if city ~= nil then
		return "The tile is within " .. GlobalParameters.CITY_MIN_RANGE .. " tiles of " .. city .. "."
	end

	return nil
end

-- The game gives no reasons for the check.
local function GetPillageHint(unit)
	local playerID = unit:GetOwner()
	local plot = Map.GetPlot(unit:GetX(), unit:GetY())
	local improvement = plot:GetImprovementType() ~= -1
	local road = plot:GetRouteType() ~= -1

	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	-- Some units pillage for less, so this only explains a refusal.
	if unit:GetMovesRemaining() < GlobalParameters.PILLAGE_MOVEMENT_COST then
		return "Pillaging takes " .. GlobalParameters.PILLAGE_MOVEMENT_COST .. " moves, and the unit has " .. unit:GetMovesRemaining() .. "."
	end

	if not improvement and not road then
		return "There is no improvement or road on the tile."
	end

	if (not improvement or plot:IsImprovementPillaged()) and (not road or plot:IsRoutePillaged()) then
		return "Nothing on the tile is left to pillage."
	end

	if plot:GetOwner() == playerID then
		return "The tile is yours."
	end

	return nil
end

-- The panel lists one check's improvements, then checks each for real.
local function GetImprovements(unit, parameters)
	local canEver, results = UnitManager.CanStartOperation(unit, UnitOperationTypes.BUILD_IMPROVEMENT, nil, parameters, true)
	local improvements = {}

	for _, index in ipairs(canEver and results and results[UnitOperationResults.IMPROVEMENTS] or {}) do
		parameters[UnitOperationTypes.PARAM_IMPROVEMENT_TYPE] = index

		if UnitManager.CanStartOperation(unit, UnitOperationTypes.BUILD_IMPROVEMENT, nil, parameters, true) then
			improvements[#improvements + 1] = { index = index, type = GameInfo.Improvements[index].ImprovementType }
		end
	end

	parameters[UnitOperationTypes.PARAM_IMPROVEMENT_TYPE] = nil

	return improvements
end

function SentientSystems_IsBuilder(row)
	return row.BuildCharges > 0
end

local function GetImproveFailure(unit, improvementType, improvements)
	return SentientSystems_GetOrderFailure(unit, "improve", SentientSystems_IsBuilder(GameInfo.Units[unit:GetUnitType()]), function()
		if unit:GetMovesRemaining() <= 0 then
			return "The unit has no moves left."
		end

		if unit:GetBuildCharges() <= 0 then
			return "The unit has no build charges left."
		end

		if #improvements == 0 then
			return "The unit can't build any improvement here."
		end

		local types = {}

		for i, improvement in ipairs(improvements) do
			types[i] = improvement.type
		end

		return "The unit can't build " .. tostring(improvementType) .. " here. It can build " .. table.concat(types, ", ") .. "."
	end)
end

local function Improve(unit, improvementType)
	local parameters = SentientSystems_GetTileParams(UnitOperationTypes, unit:GetX(), unit:GetY())
	local improvements = GetImprovements(unit, parameters)

	for _, improvement in ipairs(improvements) do
		if improvement.type == improvementType then
			parameters[UnitOperationTypes.PARAM_IMPROVEMENT_TYPE] = GameInfo.Improvements[improvement.index].Hash
			UnitManager.RequestOperation(unit, UnitOperationTypes.BUILD_IMPROVEMENT, parameters)

			return nil
		end
	end

	return GetImproveFailure(unit, improvementType, improvements)
end

-- UnitRemovedFromMap fires after the new city's events, so it's there.
SentientSystems_AddUnitAction("found_city", function(_, unit)
	return SentientSystems_DoOperation(unit, "found_city", "UNITOPERATION_FOUND_CITY", {
		kind = function(row)
			return row.FoundCity
		end,
		hint = GetFoundCityHint,
	})
end, "UnitRemovedFromMap")

-- As UnitPanel.lua's Pillage and Pillage Road: improvement, then road.
SentientSystems_AddUnitAction("pillage", function(_, unit)
	local options = {
		kind = SentientSystems_CanPillage,
		hint = GetPillageHint,
	}
	local failure = SentientSystems_DoOperation(unit, "pillage", "UNITOPERATION_PILLAGE", options)

	if failure == nil then
		return nil
	end

	local road = GameInfo.UnitOperations["UNITOPERATION_PILLAGE_ROUTE"].Hash

	if options.kind(GameInfo.Units[unit:GetUnitType()]) and UnitManager.CanStartOperation(unit, road, nil, false, OperationResultsTypes.NO_TARGETS) then
		UnitManager.RequestOperation(unit, road)

		return nil
	end

	return failure
end)

SentientSystems_AddUnitAction("improve", function(_, unit, _, _, type)
	return Improve(unit, type)
end)

local DIG_SITES = { RESOURCE_ANTIQUITY_SITE = true, RESOURCE_SHIPWRECK = true }

-- The game gives no reasons for the check.
local function GetExcavateHint(unit)
	local resource = Map.GetPlot(unit:GetX(), unit:GetY()):GetResourceType()

	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	if resource == -1 or not DIG_SITES[GameInfo.Resources[resource].ResourceType] then
		return "There is no antiquity site or shipwreck on the tile."
	end

	return nil
end

-- The game then waits on the artifacts choice.
SentientSystems_AddUnitAction("excavate", function(_, unit)
	return SentientSystems_DoOperation(unit, "excavate", "UNITOPERATION_EXCAVATE", {
		kind = function(row)
			return row.ExtractsArtifacts
		end,
		hint = GetExcavateHint,
	})
end)

-- UnitOperationTypes has no TOURISM_BOMB, so use GameInfo's hash.
SentientSystems_AddUnitAction("concert", function(_, unit)
	if not SentientSystems_HasExpansion2() then
		return "Rock bands need Gathering Storm."
	end

	return SentientSystems_DoOperation(unit, "concert", "UNITOPERATION_TOURISM_BOMB", {
		needsSeat = true,
		kind = function(row)
			local xp2 = GameInfo.Units_XP2[row.UnitType]

			return xp2 ~= nil and xp2.TourismBombPossible
		end,
		hint = function()
			return SentientSystems_GetOperationReasons(unit, GameInfo.UnitOperations.UNITOPERATION_TOURISM_BOMB.Hash)
				or "It performs on a district or wonder in another civ's territory, with moves left."
		end,
	})
end)
