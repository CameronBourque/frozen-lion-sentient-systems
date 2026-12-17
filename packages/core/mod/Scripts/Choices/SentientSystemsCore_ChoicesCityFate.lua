-- City fate, as RazeCity.lua: docs/findings/choices/city-fate.md

SentientSystems_Include("SentientSystemsCore_CityFate")

function SentientSystems_GetCityFateChoices(player)
	local list = {}

	for i, fate in ipairs(SentientSystems_GetCityFates(player)) do
		local city = fate.city

		list[i] = {
			kind = fate.kind,
			city = city:GetID(),
			name = Locale.Lookup(city:GetName()),
			x = city:GetX(),
			y = city:GetY(),
			population = city:GetPopulation(),
			districts = city:GetDistricts():GetNumZonedDistrictsRequiringPopulation(),
			options = fate.options,
		}
	end

	return #list > 0 and list or nil
end
