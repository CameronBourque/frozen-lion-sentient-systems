-- The victory rules that the victories section of the state and the victory
-- metrics share, as the tabs of World Rankings count them.

include("SentientSystemsCore_Common")

-- Returns the projects of each science stage. Gathering Storm has four stages
-- of one project, and the base game three.
function SentientSystems_GetScienceStageProjects()
	local stages = {
		{ "PROJECT_LAUNCH_EARTH_SATELLITE" },
		{ "PROJECT_LAUNCH_MOON_LANDING" },
	}

	if SentientSystems_HasExpansion2() then
		stages[3] = { "PROJECT_LAUNCH_MARS_BASE" }
		stages[4] = { "PROJECT_LAUNCH_EXOPLANET_EXPEDITION" }
	else
		stages[3] = { "PROJECT_LAUNCH_MARS_REACTOR", "PROJECT_LAUNCH_MARS_HABITATION", "PROJECT_LAUNCH_MARS_HYDROPONICS" }
	end

	return stages
end

-- Returns the progress of a science stage over the player's cities, its total
-- cost, and which of its projects are finished, by the last city, as
-- PopulateScienceInstance counts them. The first two stages count only a city
-- that has progress.
function SentientSystems_GetScienceStageProgress(other, projects, counted)
	local stats = other:GetStats()
	local total, progress, finished = 0, 0, {}

	for _, city in other:GetCities():Members() do
		local queue = city:GetBuildQueue()

		for i, projectType in ipairs(projects) do
			local index = GameInfo.Projects[projectType].Index
			local cost = queue:GetProjectCost(index)
			local done = cost

			if stats:GetNumProjectsAdvanced(index) == 0 then
				done = queue:GetProjectProgress(index)
			end

			finished[i] = false

			if counted or done ~= 0 then
				total = total + cost
				progress = progress + done
				finished[i] = done == cost
			end
		end
	end

	return progress, total, finished
end

-- Returns whether a science stage is done, as the tab's checkbox shows it.
function SentientSystems_IsScienceStageDone(progress, total)
	return total ~= 0 and progress == total
end

-- Returns the tourists a player needs: one more than the most domestic
-- tourists of any player on another team, as GatherCultureData counts them.
function SentientSystems_GetRequiredTourists(other)
	local required = 0

	for _, rival in ipairs(PlayerManager.GetAliveMajors()) do
		if rival:GetTeam() ~= other:GetTeam() then
			local staycationers = rival:GetCulture():GetStaycationers()

			if staycationers >= required then
				required = staycationers + 1
			end
		end
	end

	return required
end

-- Returns the IDs of the major players whose original capitals the player
-- holds, their own included, as ViewDomination finds them.
function SentientSystems_GetHeldCapitalOwners(other)
	local owners = {}

	for _, city in other:GetCities():Members() do
		local owner = city:GetOriginalOwner()

		if city:IsOriginalCapital() and Players[owner]:IsMajor() then
			owners[#owners + 1] = owner
		end
	end

	return owners
end

-- Returns the IDs of the living major players that follow a religion in most
-- of their cities, as GatherReligionData counts the civs converted.
function SentientSystems_GetConvertedCivs(religion)
	local converted = {}

	for _, rival in ipairs(PlayerManager.GetAliveMajors()) do
		if rival:GetReligion():GetReligionInMajorityOfCities() == religion then
			converted[#converted + 1] = rival:GetID()
		end
	end

	return converted
end
