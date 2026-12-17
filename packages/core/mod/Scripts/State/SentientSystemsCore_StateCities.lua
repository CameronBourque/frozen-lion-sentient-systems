-- Cities: docs/findings/state/city-details.md

-- GameInfo reads a 0 hash as a row index: docs/findings/state/state.md
local function GetCityProduction(city)
	local queue = city:GetBuildQueue()
	local hash = queue:GetCurrentProductionTypeHash()

	if hash == 0 then
		return nil
	end

	local row = GameInfo.Types[hash]

	return { type = row and row.Type, turnsLeft = queue:GetTurnsLeft(hash) }
end

-- Rounded down as the city panel shows them.
local function GetYields(city)
	local yields = {}

	for key, name in pairs(SENTIENTSYSTEMS_YIELDS) do
		yields[key] = SentientSystems_RoundDown(city:GetYield(YieldTypes[name]), 1)
	end

	return yields
end

-- As CreateCityStatusInstance in ReportScreen.lua.
local function GetGrowthRate(city, growth)
	local housingModifier = growth:GetHousingGrowthModifier()

	if housingModifier == 0 or city:IsOccupied() then
		return "halted"
	elseif housingModifier <= 0.5 then
		return "slowed"
	elseif growth:GetHappinessGrowthModifier() > 0 then
		return "accelerated"
	end

	return "normal"
end

-- -1 for a count that doesn't apply, as GetCityData in CitySupport.lua.
local function GetGrowth(city)
	local growth = city:GetGrowth()
	local result = {
		foodSurplus = SentientSystems_RoundDown(growth:GetFoodSurplus(), 1),
		housing = SentientSystems_RoundDown(growth:GetHousing(), 1),
		rate = GetGrowthRate(city, growth),
	}
	local turnsUntilGrowth = growth:GetTurnsUntilGrowth()

	if turnsUntilGrowth ~= -1 then
		result.turnsUntilGrowth = turnsUntilGrowth
	else
		local turnsUntilLoss = growth:GetTurnsUntilStarvation()

		if turnsUntilLoss ~= -1 then
			result.turnsUntilLoss = turnsUntilLoss
		end
	end

	return result
end

-- The city panel shows have minus need.
local function GetAmenities(city)
	local growth = city:GetGrowth()
	local mood = GameInfo.Happinesses[growth:GetHappiness()]

	return {
		have = growth:GetAmenities(),
		need = growth:GetAmenitiesNeeded(),
		mood = mood and mood.HappinessType,
		warWeariness = growth:GetAmenitiesLostFromWarWeariness(),
	}
end

-- As CreateCityStatusInstance in ReportScreen_Expansion1.lua.
local function GetCityGovernor(city)
	local governor = city.GetAssignedGovernor ~= nil and city:GetAssignedGovernor()

	if not governor then
		return nil
	end

	return { type = GameInfo.Governors[governor:GetType()].GovernorType, established = governor:IsEstablished() }
end

-- Rise and Fall adds GetCulturalIdentity, as CityPanelCulture.lua reads.
local function GetLoyalty(city)
	if city.GetCulturalIdentity == nil then
		return nil
	end

	local identity = city:GetCulturalIdentity()

	return {
		value = SentientSystems_Round(identity:GetLoyalty(), 1),
		max = identity:GetMaxLoyalty(),
		perTurn = SentientSystems_Round(identity:GetLoyaltyPerTurn(), 1),
	}
end

-- As GetCityData in CitySupport.lua; wonders sit in DISTRICT_WONDER.
local function GetCityDistricts(city)
	local buildings = city:GetBuildings()
	local districts = {}

	for _, district in city:GetDistricts():Members() do
		local plotIndex = Map.GetPlot(district:GetX(), district:GetY()):GetIndex()
		local built = {}

		for _, index in ipairs(buildings:GetBuildingsAtLocation(plotIndex)) do
			if buildings:HasBuilding(index) then
				built[#built + 1] = { type = GameInfo.Buildings[index].BuildingType, pillaged = buildings:IsPillaged(index) }
			end
		end

		districts[#districts + 1] = {
			type = GameInfo.Districts[district:GetType()].DistrictType,
			x = district:GetX(),
			y = district:GetY(),
			complete = district:IsComplete(),
			pillaged = district:IsPillaged(),
			buildings = built,
		}
	end

	return districts
end

-- As CityBanner:UpdateStats in CityBannerManager.lua.
function SentientSystems_GetCityDefense(player, city)
	local center = player:GetDistricts():FindID(city:GetDistrictID())
	local garrison, walls = DefenseTypes.DISTRICT_GARRISON, DefenseTypes.DISTRICT_OUTER
	local defense = {
		strength = SentientSystems_Round(center:GetDefenseStrength()),
		garrison = SentientSystems_GetHealth(center:GetMaxDamage(garrison), center:GetDamage(garrison)),
	}

	if center:GetMaxDamage(walls) > 0 then
		defense.walls = SentientSystems_GetHealth(center:GetMaxDamage(walls), center:GetDamage(walls))
	end

	return defense
end

-- Each entry is a table with one key, the source's text.
local function GetPowerLines(sources)
	local lines = {}

	for _, entry in ipairs(sources) do
		local name, power = next(entry)

		lines[#lines + 1] = { name = name, power = SentientSystems_Round(power, 1) }
	end

	return lines
end

-- As CityPanelPower.lua, nil without Gathering Storm.
local function GetPower(city)
	local power = city:GetPower()

	if power == nil then
		return nil
	end

	local required = power:GetRequiredPower()
	local usable = power:GetFreePower() + power:GetTemporaryPower()
	local status = "powered"

	if required == 0 then
		status = "none"
	elseif not power:IsFullyPowered() then
		status = "unpowered"
	elseif power:IsFullyPoweredByActiveProject() then
		usable = required
	end

	local sources = GetPowerLines(power:GetFreePowerSources())

	for _, line in ipairs(GetPowerLines(power:GetTemporaryPowerSources())) do
		sources[#sources + 1] = line
	end

	return {
		status = status,
		usable = SentientSystems_Round(usable, 1),
		required = SentientSystems_Round(required, 1),
		sources = sources,
		requiredBy = GetPowerLines(power:GetRequiredPowerSources()),
		generated = GetPowerLines(power:GetGeneratedPowerSources()),
	}
end

-- The banner shows it for a next religion not -1, at over 0 turns.
local function GetConversion(cityReligion)
	local nextReligion = cityReligion:GetNextReligion()
	local turns = cityReligion:GetTurnsToNextReligion()

	if nextReligion ~= nil and nextReligion ~= -1 and turns > 0 then
		return { type = GameInfo.Religions[nextReligion].ReligionType, turns = turns }
	end

	return nil
end

-- As the banner reads them: docs/findings/state/city-details.md
function SentientSystems_GetCityReligion(city)
	local cityReligion = city:GetReligion()
	local majority = cityReligion:GetMajorityReligion()
	local present = {}

	for _, entry in ipairs(cityReligion:GetReligionsInCity()) do
		local pantheon = entry.Religion <= 0

		present[#present + 1] = {
			type = pantheon and "RELIGION_PANTHEON" or GameInfo.Religions[entry.Religion].ReligionType,
			followers = entry.Followers,
			pressure = not pantheon and SentientSystems_Round(cityReligion:GetTotalPressureOnCity(entry.Religion)) or nil,
			totalPressure = not pantheon and SentientSystems_Round(entry.Pressure) or nil,
		}
	end

	return {
		majority = majority > 0 and GameInfo.Religions[majority].ReligionType or nil,
		outwardPressure = SentientSystems_Round(cityReligion:GetPressureFromCity()),
		present = present,
		converting = GetConversion(cityReligion),
	}
end

-- An action's changes use it too.
function SentientSystems_GetCityState(player, city)
	return {
		id = city:GetID(),
		name = Locale.Lookup(city:GetName()),
		x = city:GetX(),
		y = city:GetY(),
		population = city:GetPopulation(),
		amenities = GetAmenities(city),
		defense = SentientSystems_GetCityDefense(player, city),
		districts = GetCityDistricts(city),
		governor = GetCityGovernor(city),
		growth = GetGrowth(city),
		loyalty = GetLoyalty(city),
		power = GetPower(city),
		production = GetCityProduction(city),
		religion = SentientSystems_GetCityReligion(city),
		yields = GetYields(city),
	}
end

function SentientSystems_GetCityStates(player)
	local cities = {}

	for _, city in player:GetCities():Members() do
		cities[#cities + 1] = SentientSystems_GetCityState(player, city)
	end

	return cities
end
