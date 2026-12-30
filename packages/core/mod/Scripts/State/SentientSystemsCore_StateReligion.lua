-- Religion, as ReligionScreen.lua: docs/design/core/mod/state.md

-- As ViewReligion in ReligionScreen.lua, with no IDs for an unmet city.
local function GetFounded(player)
	local religion = player:GetReligion()
	local religionType = religion:GetReligionTypeCreated()

	if religionType < 0 then
		return nil
	end

	local founded = {
		type = GameInfo.Religions[religionType].ReligionType,
		name = Locale.Lookup(Game.GetReligion():GetName(religionType)),
		beliefs = {},
		majority = 0,
		cities = {},
	}

	for _, entry in ipairs(Game.GetReligion():GetReligions()) do
		if entry.Religion == religionType then
			for _, beliefIndex in ipairs(entry.Beliefs) do
				founded.beliefs[#founded.beliefs + 1] = GameInfo.Beliefs[beliefIndex].BeliefType
			end
		end
	end

	local holyCity = CityManager.GetCity(religion:GetHolyCityID())

	founded.holyCity = holyCity and holyCity:GetID()

	for _, owner in ipairs(PlayerManager.GetAlive()) do
		local ownerID = owner:GetID()
		local known = SentientSystems_IsKnownPlayer(player:GetID(), ownerID)

		for _, city in owner:GetCities():Members() do
			local cityReligion = city:GetReligion()

			if cityReligion:GetMajorityReligion() == religionType then
				founded.majority = founded.majority + 1
			end

			for _, present in ipairs(cityReligion:GetReligionsInCity()) do
				if present.Religion == religionType and present.Followers > 0 then
					founded.cities[#founded.cities + 1] = {
						owner = known and ownerID or nil,
						city = known and city:GetID() or nil,
						unmet = (not known) or nil,
						followers = present.Followers,
					}
				end
			end
		end
	end

	return founded
end

-- As ViewMyReligion and the WorkingTowards views.
function SentientSystems_GetReligionState(player)
	local religion = player:GetReligion()
	local pantheon = religion:GetPantheon()
	local state = { founded = GetFounded(player) }

	if pantheon < 0 then
		state.pantheonFaith = Game.GetReligion():GetMinimumFaithNextPantheon()
	else
		state.pantheon = GameInfo.Beliefs[pantheon].BeliefType

		if religion:GetNumBeliefsEarned() == 0 then
			state.prophet = religion:HasReligiousFoundingUnit()
		end
	end

	return state
end
