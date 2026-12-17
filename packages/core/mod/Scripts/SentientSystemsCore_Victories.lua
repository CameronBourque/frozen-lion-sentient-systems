-- Victory rules, as World Rankings: docs/findings/state/victories/README.md

include("SentientSystemsCore_Common")

-- Gathering Storm has four stages of one project, the base game three.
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

-- As PopulateScienceInstance; early stages count only cities with progress.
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

function SentientSystems_IsScienceStageDone(progress, total)
	return total ~= 0 and progress == total
end

-- As GatherCultureData.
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

-- As ViewDomination.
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

-- As GatherReligionData.
function SentientSystems_GetConvertedCivs(religion)
	local converted = {}

	for _, rival in ipairs(PlayerManager.GetAliveMajors()) do
		if rival:GetReligion():GetReligionInMajorityOfCities() == religion then
			converted[#converted + 1] = rival:GetID()
		end
	end

	return converted
end
