-- The science part of the victories section, as the Science tab of World
-- Rankings shows it (PopulateScienceInstance, GetTooltipForScienceProject).
-- Shape: bridge/src/state/victories.ts.

SentientSystems_Include("SentientSystemsCore_Victories")

local function HasSpaceport(other)
	local spaceport = GameInfo.Districts["DISTRICT_SPACEPORT"].Index

	for _, district in other:GetDistricts():Members() do
		if district:IsComplete() and district:GetType() == spaceport then
			return true
		end
	end

	return false
end

-- Returns the tasks of a stage, in the tooltip's order: the Spaceport for the
-- first stage, then for each project the tech it needs, if any, and the
-- project.
local function GetTasks(other, projects, finished, withSpaceport)
	local tasks = {}
	local techs = other:GetTechs()

	if withSpaceport then
		tasks[1] = { kind = "district", type = "DISTRICT_SPACEPORT", done = HasSpaceport(other) }
	end

	for i, projectType in ipairs(projects) do
		local tech = GameInfo.Projects[projectType].PrereqTech

		if tech ~= nil then
			tasks[#tasks + 1] = { kind = "tech", type = tech, done = techs:HasTech(GameInfo.Technologies[tech].Index) }
		end

		tasks[#tasks + 1] = { kind = "project", type = projectType, done = finished[i] == true }
	end

	return tasks
end

-- Returns the player's stages. With Gathering Storm, once the player has
-- launched the exoplanet expedition, it adds lightYears, whose needed is the
-- viewing player's, as the tab reads it.
function SentientSystems_GetScienceDetails(player, other)
	local details = { stages = {} }
	local stats = other:GetStats()

	for i, projects in ipairs(SentientSystems_GetScienceStageProjects()) do
		local progress, total, finished = SentientSystems_GetScienceStageProgress(other, projects, i > 2)

		details.stages[i] = {
			progress = total == 0 and 0 or SentientSystems_Round(progress / total, 3),
			done = SentientSystems_IsScienceStageDone(progress, total),
			tasks = GetTasks(other, projects, finished, i == 1),
		}
	end

	if SentientSystems_HasExpansion2() and details.stages[4].done then
		local needed = player:GetStats():GetScienceVictoryPointsTotalNeeded()

		details.lightYears = {
			current = SentientSystems_Round(math.min(stats:GetScienceVictoryPoints(), needed), 1),
			needed = needed,
			perTurn = SentientSystems_Round(stats:GetScienceVictoryPointsPerTurn(), 1),
		}
	end

	return details
end
