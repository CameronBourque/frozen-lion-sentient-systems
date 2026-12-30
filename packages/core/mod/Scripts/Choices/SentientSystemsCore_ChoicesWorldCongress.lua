-- World Congress: docs/findings/choices/world-congress.md

SentientSystems_Include("SentientSystemsCore_WorldCongress")

-- Without the sender and targetID, which only the requests need.
local function GetShownProposals(proposals)
	local shown = {}

	for i, proposal in ipairs(proposals) do
		shown[i] = {
			type = proposal.type,
			name = proposal.name,
			description = proposal.description,
			target = proposal.target,
			unmet = proposal.unmet,
			cost = proposal.cost,
			disabled = proposal.disabled,
		}
	end

	return shown
end

-- By player ID, before the IDs of unmet voters are hidden.
local function GetSortedSelections(selections)
	local sorted = {}

	for _, selection in pairs(selections) do
		sorted[#sorted + 1] = selection
	end

	table.sort(sorted, function(a, b)
		return tonumber(a.PlayerID) < tonumber(b.PlayerID)
	end)

	return sorted
end

local function GetChosenTarget(data, localPlayerID)
	if data.TargetType == "PlayerType" then
		local playerID = tonumber(data.ChosenThing)

		return playerID ~= -1 and SentientSystems_GetCongressPlayerName(playerID, localPlayerID) or ""
	end

	return Locale.Lookup(data.ChosenThing)
end

local function GetOutcomes(data, localPlayerID, turnsLeft)
	local outcomes = {}

	for _, resolution in pairs(data) do
		if type(resolution) == "table" then
			local outcome = {
				name = Locale.Lookup(GameInfo.Resolutions[resolution.Type].Name),
				elected = resolution.ChosenLabel,
				text = SentientSystems_LookupText(resolution.ChosenOption),
				target = GetChosenTarget(resolution, localPlayerID),
				turnsLeft = turnsLeft,
			}

			if resolution.PlayerSelections ~= nil then
				outcome.votes = {}

				for _, option in ipairs(SENTIENTSYSTEMS_RESOLUTION_OPTIONS) do
					outcome.votes[option.key] = 0
				end

				outcome.voters = {}

				for _, selection in ipairs(GetSortedSelections(resolution.PlayerSelections)) do
					local side = SentientSystems_FindResolutionOption(selection.OptionChosen).key
					local playerID = tonumber(selection.PlayerID)
					local shownID, unmet = SentientSystems_GetShownPlayer(localPlayerID, playerID)
					local chosen = { TargetType = resolution.TargetType, ChosenThing = selection.ResolutionTarget }

					outcome.votes[side] = outcome.votes[side] + selection.Votes
					outcome.voters[#outcome.voters + 1] = {
						player = shownID,
						unmet = unmet,
						name = SentientSystems_GetCongressPlayerName(playerID, localPlayerID),
						option = side,
						target = GetChosenTarget(chosen, localPlayerID),
						votes = selection.Votes,
					}
				end
			end

			outcomes[#outcomes + 1] = outcome
		end
	end

	table.sort(outcomes, function(a, b)
		return a.name < b.name
	end)

	return outcomes
end

-- The screen opens only from its notification, so read under its blocker.
function SentientSystems_GetWorldCongressChoices(player)
	local playerID = player:GetID()
	local congress = Game.GetWorldCongress()
	local choice = {}

	if congress:IsInSession() then
		local session = SentientSystems_GetCongressSession(player)

		if session == nil then
			return nil
		end

		choice.resolutions = session.resolutions
		choice.proposals = GetShownProposals(session.proposals)
		choice.session = #session.resolutions > 0 and "regular" or "special"
		choice.voteCosts = session.voteCosts
	else
		local available = SentientSystems_GetCongressAvailable(player)

		choice.available = #available > 0 and GetShownProposals(available) or nil

		if SentientSystems_HasBlocker(playerID, "ENDTURN_BLOCKING_WORLD_CONGRESS_LOOK") then
			local turnsLeft = congress:GetMeetingStatus().TurnsLeft + 1

			choice.session = "review"
			choice.results = GetOutcomes(congress:GetReview(playerID).Resolutions, playerID)
			choice.effects = GetOutcomes(congress:GetResolutions(playerID), playerID, turnsLeft)
		elseif choice.available == nil then
			return nil
		end
	end

	choice.favor = player:GetFavor()

	return choice
end
