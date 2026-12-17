-- Production, as ProductionPanel.lua: docs/findings/choices/production.md

SentientSystems_Include("SentientSystemsCore_Placement")

-- params is a hash, or a table naming a unit and its formation.
local function CheckBlocked(buildQueue, params, option)
	local canProduce, results = buildQueue:CanProduce(params, false, true)

	if not canProduce then
		option.blocked = SentientSystems_GetFailureReasons(results, CityCommandResults.FAILURE_REASONS)
	end

	return results
end

local function FormationOption(buildQueue, row, formation, cost)
	local option = { cost = cost, turns = buildQueue:GetTurnsLeft(row.Hash, formation) }

	CheckBlocked(buildQueue, { UnitType = row.Hash, MilitaryFormationType = formation }, option)

	return option
end

-- Listed when CanProduce allows it in a test, greyed when it refuses.
local function GetUnitOptions(city)
	local buildQueue = city:GetBuildQueue()
	local units = {}

	for row in GameInfo.Units() do
		local params = { UnitType = row.Hash, MilitaryFormationType = MilitaryFormationTypes.STANDARD_MILITARY_FORMATION }

		if not row.MustPurchase and buildQueue:CanProduce(params, true) then
			local option = { type = row.UnitType, cost = buildQueue:GetUnitCost(row.Index), turns = buildQueue:GetTurnsLeft(row.Hash) }
			local progress = buildQueue:GetUnitProgress(row.Index)
			local results = CheckBlocked(buildQueue, params, option)

			-- The panel shows progress only once there is some.
			if progress > 0 then
				option.progress = progress
			end

			if results ~= nil and results[CityOperationResults.CAN_TRAIN_CORPS] then
				option.corps = FormationOption(buildQueue, row, MilitaryFormationTypes.CORPS_MILITARY_FORMATION, buildQueue:GetUnitCorpsCost(row.Index))
			end

			if results ~= nil and results[CityOperationResults.CAN_TRAIN_ARMY] then
				option.army = FormationOption(buildQueue, row, MilitaryFormationTypes.ARMY_MILITARY_FORMATION, buildQueue:GetUnitArmyCost(row.Index))
			end

			units[#units + 1] = option
		end
	end

	return units
end

-- GameInfo.Types reads 0 as its first row, so check 0 first.
local function CurrentProduction(buildQueue)
	local hash = buildQueue:GetCurrentProductionTypeHash()
	local row = hash ~= 0 and GameInfo.Types[hash] or nil

	return hash, row and row.Type
end

-- The panel compares the first key itself and the second one's text.
local NO_SUITABLE_LOCATION_KEY = "LOC_DISTRICT_ZONE_NO_SUITABLE_LOCATION"
local FLOODED_KEY = "LOC_DISTRICT_REPAIR_LOCATION_FLOODED"

local function HasReason(reasons, reason)
	for _, candidate in ipairs(reasons or {}) do
		if candidate == reason then
			return true
		end
	end

	return false
end

local function OnlyReason(reasons, reason)
	for _, candidate in ipairs(reasons) do
		if candidate ~= reason then
			return false
		end
	end

	return true
end

local function HasPlaced(city, districtIndex)
	for _, district in city:GetDistricts():Members() do
		if district:GetType() == districtIndex then
			return true
		end
	end

	return false
end

-- As PopulateDistrictsWithNestedBuildings in ProductionPanel.lua.
local function IsBuilt(row, cityDistricts, progress)
	return row.OnePerCity and cityDistricts:HasDistrict(row.Index) and cityDistricts:IsComplete(row.Index)
		and not cityDistricts:IsPillaged(row.Index) and not cityDistricts:IsContaminated(row.Index) and progress == 0
end

-- The panel's tile rules: docs/findings/choices/districts.md
local function GetDistrictOptions(city, purchasable)
	local buildQueue = city:GetBuildQueue()
	local cityDistricts = city:GetDistricts()
	local currentHash = buildQueue:GetCurrentProductionTypeHash()
	local districts = {}

	for row in GameInfo.Districts() do
		local inPanel = (row.Hash ~= currentHash or not row.OnePerCity) and not row.InternalOnly
		local progress = buildQueue:GetDistrictProgress(row.Index)

		if inPanel and (buildQueue:CanProduce(row.Hash, true) or cityDistricts:HasDistrict(row.Index)) and not IsBuilt(row, cityDistricts, progress) then
			local canProduce, results = buildQueue:CanProduce(row.Hash, false, true)
			local reasons = results and results[CityCommandResults.FAILURE_REASONS]
			local option = { type = row.DistrictType, cost = buildQueue:GetDistrictCost(row.Index), turns = buildQueue:GetTurnsLeft(row.DistrictType) }
			local blocked = not canProduce

			local tiles, purchaseTiles = SentientSystems_GetDistrictTiles(city, purchasable, row)

			if #tiles + #purchaseTiles == 0 then
				blocked = blocked or not HasPlaced(city, row.Index) or HasReason(reasons, Locale.Lookup(FLOODED_KEY))
			elseif blocked and reasons ~= nil and #reasons > 0 then
				blocked = not OnlyReason(reasons, NO_SUITABLE_LOCATION_KEY)
			end

			if progress > 0 then
				option.progress = progress
			end

			if cityDistricts:IsPillaged(row.Index) then
				option.repair = true
			end

			if blocked then
				option.blocked = SentientSystems_GetFailureReasons(results, CityCommandResults.FAILURE_REASONS)
			end

			districts[#districts + 1] = option
		end
	end

	return districts
end

local function BuildingOption(buildQueue, row, pillaged)
	local option = { type = row.BuildingType, cost = buildQueue:GetBuildingCost(row.Index), turns = buildQueue:GetTurnsLeft(row.Hash) }
	local progress = buildQueue:GetBuildingProgress(row.Index)

	if progress > 0 then
		option.progress = progress
	end

	if pillaged then
		option.repair = true
	end

	return option
end

-- A must-buy building is listed only when pillaged, to repair it.
local function GetBuildingAndWonderOptions(city, purchasable)
	local buildQueue = city:GetBuildQueue()
	local cityBuildings = city:GetBuildings()
	local currentHash, currentType = CurrentProduction(buildQueue)
	local buildings, wonders = {}, {}

	for row in GameInfo.Buildings() do
		local pillaged = cityBuildings:IsPillaged(row.Hash)
		local districtInProduction = row.PrereqDistrict ~= nil and row.PrereqDistrict == currentType

		if row.Hash ~= currentHash and (not row.MustPurchase or pillaged) and not districtInProduction and buildQueue:CanProduce(row.Hash, true) then
			local option = BuildingOption(buildQueue, row, pillaged)

			if row.IsWonder then
				local canProduce, results = buildQueue:CanProduce(row.Hash, false, true)

				local tiles, purchaseTiles = SentientSystems_GetWonderTiles(city, purchasable, row)

				local noLocation = results ~= nil and results[CityOperationResults.NO_SUITABLE_LOCATION] == true

				if not canProduce and not (noLocation and #tiles + #purchaseTiles > 0) then
					option.blocked = SentientSystems_GetFailureReasons(results, CityCommandResults.FAILURE_REASONS)
				end

				wonders[#wonders + 1] = option
			else
				option.district = row.PrereqDistrict
				CheckBlocked(buildQueue, row.Hash, option)
				buildings[#buildings + 1] = option
			end
		end
	end

	return buildings, wonders
end

-- Repeatable when MaxPlayerInstances isn't 1.
local function GetProjectOptions(city)
	local buildQueue = city:GetBuildQueue()
	local projects = {}

	for row in GameInfo.Projects() do
		if buildQueue:CanProduce(row.Hash, true) then
			local option = { type = row.ProjectType, cost = buildQueue:GetProjectCost(row.Index), turns = buildQueue:GetTurnsLeft(row.ProjectType) }
			local progress = buildQueue:GetProjectProgress(row.Index)

			if progress > 0 then
				option.progress = progress
			end

			if row.MaxPlayerInstances ~= 1 then
				option.repeatable = true
			end

			CheckBlocked(buildQueue, row.Hash, option)
			projects[#projects + 1] = option
		end
	end

	return projects
end

function SentientSystems_GetProductionChoices(player, cityID)
	local production = {}

	for _, city in SentientSystems_GetChosenCities(player, cityID) do
		local purchasable = SentientSystems_GetPurchasablePlots(city)
		local buildings, wonders = GetBuildingAndWonderOptions(city, purchasable)

		production[#production + 1] = {
			city = city:GetID(),
			name = Locale.Lookup(city:GetName()),
			units = GetUnitOptions(city),
			buildings = buildings,
			districts = GetDistrictOptions(city, purchasable),
			wonders = wonders,
			projects = GetProjectOptions(city),
		}
	end

	return production
end
