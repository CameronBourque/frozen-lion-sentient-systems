-- Tiles: docs/findings/state/tile-visibility.md

-- As IsResourceVisible in PlotToolTip.lua.
local function GetResource(plot, resources)
	local resource = GameInfo.Resources[plot:GetResourceType()]

	if resource == nil or not resources:IsResourceVisible(plot:GetResourceTypeHash()) then
		return nil
	end

	return resource.ResourceType
end

-- The game uses -1 for none.
local function TypeAt(rows, index, column)
	local row = rows[index]

	return row and row[column]
end

-- So a flag that is usually false is left out of the JSON.
local function TrueOrNil(value)
	return value or nil
end

-- PlotToolTip.lua leaves it out for water but a natural wonder.
local function GetAppeal(plot)
	local feature = GameInfo.Features[plot:GetFeatureType()]

	if plot:IsWater() and not (feature and feature.NaturalWonder) then
		return nil
	end

	local appeal = plot:GetAppeal()

	return appeal ~= 0 and appeal or nil
end

-- PlotToolTip.lua leaves the line out for water too.
local function GetContinent(plot)
	local continent = plot:GetContinentType()

	return continent ~= -1 and continent or nil
end

-- Lifetime tourism is only in text: docs/findings/state/tourism.md
local function GetTourism(culture, index)
	local tourism = culture:GetTourismAt(index)

	if tourism <= 0 then
		return {}
	end

	local lines = SentientSystems_GetTooltipLines(culture:GetTourismTooltipAt(index))
	local result = { tourism = tourism, tourists = culture:GetTouristsAt(index), sources = lines }

	if #lines >= 5 then
		result.sources = {}

		for i = 4, #lines - 1 do
			result.sources[#result.sources + 1] = lines[i]
		end

		local lifetime = (lines[#lines]:match("([" .. SENTIENTSYSTEMS_CHARS.digit .. ",]+)[^" .. SENTIENTSYSTEMS_CHARS.digit .. "]*$") or ""):gsub(",", "")

		result.lifetime = tonumber(lifetime)
	end

	return result
end

-- As PlotToolTip.lua shows them.
function SentientSystems_GetTileStates(playerID)
	local visibility = PlayersVisibility[playerID]
	local fallout = Game.GetFalloutManager()
	local resources = Players[playerID]:GetResources()
	local culture = Players[playerID]:GetCulture()
	local tiles = {}

	for index = 0, Map.GetPlotCount() - 1 do
		if visibility:IsRevealed(index) then
			local plot = Map.GetPlotByIndex(index)
			local improvement = TypeAt(GameInfo.Improvements, plot:GetImprovementType(), "ImprovementType")
			local route = TypeAt(GameInfo.Routes, plot:GetRouteType(), "RouteType")
			local owner = plot:GetOwner()
			local tourism = owner == playerID and GetTourism(culture, index) or {}
			local falloutTurns = fallout:GetFalloutTurnsRemaining(index)

			tiles[#tiles + 1] = {
				x = plot:GetX(),
				y = plot:GetY(),
				terrain = GameInfo.Terrains[plot:GetTerrainType()].TerrainType,
				feature = TypeAt(GameInfo.Features, plot:GetFeatureType(), "FeatureType"),
				resource = GetResource(plot, resources),
				owner = owner ~= -1 and owner or nil,
				district = TypeAt(GameInfo.Districts, plot:GetDistrictType(), "DistrictType"),
				improvement = improvement,
				improvementPillaged = improvement and TrueOrNil(plot:IsImprovementPillaged()),
				route = route,
				routePillaged = route and TrueOrNil(plot:IsRoutePillaged()),
				appeal = GetAppeal(plot),
				continent = GetContinent(plot),
				fallout = falloutTurns > 0 and falloutTurns or nil,
				visible = visibility:IsVisible(index),
				tourism = tourism.tourism,
				tourists = tourism.tourists ~= 0 and tourism.tourists or nil,
				lifetime = tourism.lifetime,
				sources = tourism.sources,
			}
		end
	end

	return tiles
end
