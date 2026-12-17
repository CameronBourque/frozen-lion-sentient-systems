-- Resources, as ReportScreen.lua: docs/findings/state/reports/resources.md

local CLASSES = {
	RESOURCECLASS_STRATEGIC = "strategic",
	RESOURCECLASS_LUXURY = "luxury",
	RESOURCECLASS_BONUS = "bonus",
}

-- The report leaves out artifacts, as AddResourceData.
local function Add(entries, index, source, amount)
	local row = GameInfo.Resources[index]
	local class = CLASSES[row.ResourceClassType]

	if class == nil then
		return
	end

	if entries[index] == nil then
		entries[index] = { type = row.ResourceType, name = Locale.Lookup(row.Name), class = class, sources = {}, total = 0 }
	end

	if source ~= nil then
		source.amount = amount
		entries[index].sources[#entries[index].sources + 1] = source
	end

	entries[index].total = entries[index].total + amount
end

-- As GetCityResourceData in both report screens.
local function AddOwned(player, entries, stockpiles)
	local resources = player:GetResources()

	for _, city in player:GetCities():Members() do
		local amounts = {}

		if stockpiles then
			for _, extracted in ipairs(resources:GetResourcesExtractedByCity(city:GetID(), ResultFormat.SUMMARY) or {}) do
				if extracted.Amount > 0 then
					amounts[extracted.ResourceType] = extracted.Amount
				end
			end
		else
			for _, plotID in ipairs(Map.GetCityPlots():GetPurchasedPlots(city)) do
				local plot = Map.GetPlotByIndex(plotID)
				local index = plot:GetResourceType()

				if index ~= -1 and resources:IsResourceExtractableAt(plot) then
					amounts[index] = (amounts[index] or 0) + 1
				end
			end
		end

		local indexes = {}

		for index in pairs(amounts) do
			indexes[#indexes + 1] = index
		end

		table.sort(indexes)

		for _, index in ipairs(indexes) do
			Add(entries, index, { kind = "city", city = { owner = player:GetID(), id = city:GetID() }, name = Locale.Lookup(city:GetName()) }, amounts[index])
		end
	end
end

-- As GetData in ReportScreen.lua.
local function AddDeals(player, entries)
	for _, entry in ipairs(SentientSystems_GetDealItems(player:GetID(), DealItemTypes.RESOURCES)) do
		Add(entries, entry.item:GetValueType(), { kind = "deal", player = entry.player, turnsLeft = entry.turnsLeft }, entry.amount)
	end
end

-- As GetData in ReportScreen.lua.
local function AddSuzerain(player, entries)
	for _, minor in ipairs(PlayerManager.GetAliveMinors()) do
		local influence = minor:GetInfluence()

		if influence ~= nil and influence:GetSuzerain() == player:GetID() then
			for row in GameInfo.Resources() do
				local amount = minor:GetResources():GetExportedResourceAmount(row.Index)

				if amount > 0 then
					Add(entries, row.Index, { kind = "suzerain", player = minor:GetID() }, amount)
				end
			end
		end
	end
end

-- As AppendXP2ResourceData in ReportScreen_Expansion2.lua.
local function AddGatheringStorm(player, entries)
	local resources = player:GetResources()

	for row in GameInfo.Resources() do
		local units = resources:GetUnitResourceDemandPerTurn(row.Hash)
		local power = resources:GetPowerResourceDemandPerTurn(row.Hash)
		local reserved = resources:GetReservedResourceAmount(row.Hash)
		local stockpile = resources:GetResourceAmount(row.Hash)
		local imported = resources:GetResourceImportPerTurn(row.Hash)

		if units > 0 then
			Add(entries, row.Index, { kind = "units" }, -units)
		end

		if power > 0 then
			Add(entries, row.Index, { kind = "power" }, -power)
		end

		if reserved > 0 then
			Add(entries, row.Index, { kind = "reserve" }, -reserved)
		end

		if entries[row.Index] == nil and stockpile > 0 then
			Add(entries, row.Index, { kind = imported > 0 and "cityStates" or "other" }, stockpile)
		elseif imported > 0 then
			Add(entries, row.Index, { kind = "cityStates" }, imported)
		end
	end
end

-- With Gathering Storm, a strategic's accumulation less its use.
local function GetHeld(resources, row, stockpiles)
	if stockpiles and row.ResourceClassType == "RESOURCECLASS_STRATEGIC" then
		return resources:GetResourceAccumulationPerTurn(row.ResourceType)
			- resources:GetUnitResourceDemandPerTurn(row.ResourceType)
			- resources:GetPowerResourceDemandPerTurn(row.ResourceType)
	end

	return resources:GetResourceAmount(row.Index)
end

-- As AddMiscResourceData; the report calls it Gameplay Bonuses.
local function AddOther(player, entries, stockpiles)
	local resources = player:GetResources()

	for row in GameInfo.Resources() do
		local held = GetHeld(resources, row, stockpiles)
		local entry = entries[row.Index]

		if stockpiles and held ~= 0 or held > 0 then
			if entry == nil then
				Add(entries, row.Index, { kind = "other" }, held)
			elseif held > entry.total then
				Add(entries, row.Index, { kind = "other" }, held - entry.total)
			end
		end

		if stockpiles and resources:GetResourceAmount(row.ResourceType) > 0 then
			Add(entries, row.Index, nil, 0)
		end
	end
end

-- As ViewResourcesPage in ReportScreen.lua.
local function GetAllocation(player, index)
	local cities = {}

	for _, allocation in ipairs(player:GetResources():GetResourceAllocationCities(index)) do
		cities[#cities + 1] = { city = { owner = player:GetID(), id = allocation.CityID }, amount = allocation.AllocationAmount }
	end

	return #cities > 0 and cities or nil
end

function SentientSystems_GetResourcesState(player)
	local resources = player:GetResources()
	local stockpiles = resources.GetResourceStockpileCap ~= nil
	local entries, list = {}, {}

	AddOwned(player, entries, stockpiles)
	AddDeals(player, entries)
	AddSuzerain(player, entries)

	if stockpiles then
		AddGatheringStorm(player, entries)
	end

	AddOther(player, entries, stockpiles)

	for row in GameInfo.Resources() do
		local entry = entries[row.Index]

		if entry ~= nil then
			entry.cities = GetAllocation(player, row.Index)

			if stockpiles and entry.class == "strategic" then
				entry.perTurn, entry.total = entry.total, nil
				entry.stockpile = resources:GetResourceAmount(row.Index)
				entry.max = resources:GetResourceStockpileCap(row.Index)
			end

			list[#list + 1] = entry
		end
	end

	return list
end
