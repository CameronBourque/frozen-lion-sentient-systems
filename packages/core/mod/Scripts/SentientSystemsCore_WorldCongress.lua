-- Congress rules: docs/findings/choices/world-congress.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Visibility")

-- As OnVoteResolution in WorldCongressPopup.lua.
SENTIENTSYSTEMS_RESOLUTION_OPTIONS = {
	{ key = "A", number = 1, column = "Effect1Description" },
	{ key = "B", number = 2, column = "Effect2Description" },
}

-- The choice reads a vote by its number, and the action by its letter.
function SentientSystems_FindResolutionOption(keyOrNumber)
	for _, option in ipairs(SENTIENTSYSTEMS_RESOLUTION_OPTIONS) do
		if option.key == keyOrNumber or option.number == keyOrNumber then
			return option
		end
	end

	return nil
end

-- As GetVisiblePlayerNameAndIcons in PlayerSupport.lua.
function SentientSystems_GetCongressPlayerName(playerID, localPlayerID)
	if not SentientSystems_IsKnownPlayer(localPlayerID, playerID) then
		return Locale.Lookup("LOC_DIPLOPANEL_UNMET_PLAYER")
	end

	return Locale.Lookup(PlayerConfigurations[playerID]:GetPlayerName())
end

local function GetPlayerEntries(list, localPlayerID)
	local playerIDs, entries = {}, {}

	for _, value in pairs(list or {}) do
		playerIDs[#playerIDs + 1] = tonumber(value)
	end

	table.sort(playerIDs)

	for i, playerID in ipairs(playerIDs) do
		local shownID, unmet = SentientSystems_GetShownPlayer(localPlayerID, playerID)

		entries[i] = { player = shownID, unmet = unmet }
	end

	return entries
end

-- Sorted by type so the order doesn't depend on the game's hashes.
local function GetProposalEntries(categories)
	local entries = {}

	for _, category in pairs(categories or {}) do
		for _, proposal in ipairs(category.ProposalsOfType) do
			entries[#entries + 1] = { proposal = proposal, cost = category.FavorCost }
		end
	end

	table.sort(entries, function(a, b)
		return a.proposal.TypeName < b.proposal.TypeName
	end)

	return entries
end

-- As PopulateResolutions.
local function GetResolutions(data, localPlayerID)
	local resolutions = {}

	for i, resolution in pairs(data) do
		if type(i) == "number" then
			local row = GameInfo.Resolutions[resolution.Type]
			local targets = {}

			for index, target in ipairs(resolution.PossibleTargets) do
				if resolution.TargetType == "PlayerType" then
					local playerID = tonumber(target)
					local shownID, unmet = SentientSystems_GetShownPlayer(localPlayerID, playerID)

					targets[index] = {
						index = index,
						player = shownID,
						unmet = unmet,
						name = SentientSystems_GetCongressPlayerName(playerID, localPlayerID),
					}
				else
					targets[index] = { index = index, name = Locale.Lookup(target) }
				end
			end

			local options = {}

			for _, option in ipairs(SENTIENTSYSTEMS_RESOLUTION_OPTIONS) do
				options[option.key] = SentientSystems_LookupText(row[option.column])
			end

			resolutions[#resolutions + 1] = {
				type = row.ResolutionType,
				name = Locale.Lookup(row.Name),
				options = options,
				targetType = resolution.TargetType,
				targets = targets,
				favored = GetPlayerEntries(resolution.FavoredPlayerIDs, localPlayerID),
				disfavored = GetPlayerEntries(resolution.DisfavoredPlayerIDs, localPlayerID),
			}
		end
	end

	table.sort(resolutions, function(a, b)
		return a.type < b.type
	end)

	return resolutions
end

-- As PopulateProposalStack. A competition's targetID is below 0.
local function GetFloorProposals(data, localPlayerID)
	local proposals = {}

	for _, entry in ipairs(GetProposalEntries(data.Proposals)) do
		local proposal = entry.proposal
		local target, unmet = SentientSystems_GetShownPlayer(localPlayerID, proposal.Target)

		proposals[#proposals + 1] = {
			type = proposal.TypeName,
			name = proposal.Name,
			description = SentientSystems_CleanText(proposal.Description),
			sender = proposal.Sender,
			targetID = proposal.Target,
			target = target,
			unmet = unmet,
		}
	end

	return proposals
end

-- The screen opens only from the blocker's notification.
function SentientSystems_GetCongressSession(player)
	local playerID = player:GetID()
	local congress = Game.GetWorldCongress()

	if not congress:IsInSession() or not SentientSystems_HasBlocker(playerID, "ENDTURN_BLOCKING_WORLD_CONGRESS_SESSION") then
		return nil
	end

	local costs = congress:GetVotesandFavorCost(playerID)
	local voteCosts = {}

	for votes = 1, costs.MaxVotes do
		voteCosts[votes] = costs[votes - 1]
	end

	return {
		resolutions = GetResolutions(congress:GetResolutions(playerID), playerID),
		proposals = GetFloorProposals(congress:GetProposals(playerID), playerID),
		voteCosts = voteCosts,
	}
end

-- As PopulateEmergencyProposals.
function SentientSystems_GetCongressAvailable(player)
	local available = {}

	for _, entry in ipairs(GetProposalEntries(Game.GetWorldCongress():GetEmergencies(player:GetID()).Proposals)) do
		local proposal = entry.proposal
		local target, unmet = SentientSystems_GetShownPlayer(player:GetID(), proposal.Target)

		available[#available + 1] = {
			type = proposal.TypeName,
			name = proposal.Name,
			description = SentientSystems_CleanText(proposal.Description),
			targetID = proposal.Target,
			target = target,
			unmet = unmet,
			cost = entry.cost,
			disabled = proposal.Disabled == true,
		}
	end

	return available
end
