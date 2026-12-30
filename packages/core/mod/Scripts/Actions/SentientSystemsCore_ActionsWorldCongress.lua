-- World Congress: docs/design/core/mod/actions/world-congress.md

SentientSystems_Include("SentientSystemsCore_WorldCongress")

-- A second submit breaks the votes and their Favor.
local votedTurns = {}

-- By its type alone with no target, or one that the player hasn't met.
local function NameProposal(type, target)
	return tostring(type) .. (target ~= nil and " with target " .. tostring(target) or "")
end

local function FindResolution(session, type)
	for _, resolution in ipairs(session.resolutions) do
		if resolution.type == type then
			return resolution
		end
	end

	return nil
end

local function FindProposal(proposals, type, target)
	for _, proposal in ipairs(proposals) do
		if proposal.type == type and proposal.target == target then
			return proposal
		end
	end

	return nil
end

local function ListProposals(proposals)
	local names = {}

	for i, proposal in ipairs(proposals) do
		names[i] = NameProposal(proposal.type, proposal.target)
	end

	return #names > 0 and table.concat(names, ", ") or "none"
end

local function IsWholeNumber(value, most)
	return type(value) == "number" and value >= 1 and value <= most and value % 1 == 0
end

-- As OnVoteResolution, which stops at the costs list's most votes.
local function GetCountFailure(session, vote, name)
	local most = #session.voteCosts

	if not IsWholeNumber(vote.votes, most) then
		return "Cast 1 to " .. most .. " votes on " .. name .. ", not " .. tostring(vote.votes) .. "."
	end

	return nil
end

-- As PopulateChoicePulldown: one option and one of its targets.
local function GetResolutionVoteFailure(session, resolution, vote)
	local name = resolution.type

	if type(vote.option) ~= "string" or SentientSystems_FindResolutionOption(vote.option) == nil then
		return "Choose option A or B for " .. name .. ", not " .. tostring(vote.option) .. "."
	end

	if not IsWholeNumber(vote.target, #resolution.targets) then
		return "Choose a target from 1 to " .. #resolution.targets .. " for " .. name .. ", not " .. tostring(vote.target) .. ". Use the index of one of its targets."
	end

	return GetCountFailure(session, vote, name)
end

-- WC_VOTING_BLOCKER_HAVENT_MET_TARGET blocks a vote for or against.
local function GetVotableProposals(session)
	local votable = {}

	for _, proposal in ipairs(session.proposals) do
		if not proposal.unmet then
			votable[#votable + 1] = proposal
		end
	end

	return votable
end

-- As OnVoteProposal.
local function GetProposalVoteFailure(session, vote)
	local name = NameProposal(vote.type, vote.target)
	local votable = GetVotableProposals(session)

	if FindProposal(votable, vote.type, vote.target) == nil then
		return name .. " isn't a resolution or a proposal you can vote on. Use one of " .. ListProposals(votable) .. "."
	end

	local failure = GetCountFailure(session, vote, name)

	return failure and failure .. " Leave a proposal out to abstain."
end

local function GetVoteFailure(session, vote, seen)
	if type(vote) ~= "table" then
		return "Each vote is a table with a type, a target, and votes."
	end

	local resolution = FindResolution(session, vote.type)
	local key = resolution and resolution.type or NameProposal(vote.type, vote.target)

	if seen[key] then
		return "You voted on " .. key .. " twice. Give each one vote."
	end

	seen[key] = true

	if resolution ~= nil then
		return GetResolutionVoteFailure(session, resolution, vote)
	end

	return GetProposalVoteFailure(session, vote)
end

-- As CanMoveToNextPhase and UpdateWorkingFavor.
local function GetVotesFailure(session, votes, favor)
	if type(votes) ~= "table" then
		return "The votes are a list of tables, each with a type, a target, and votes."
	end

	local seen, cost = {}, 0

	for _, vote in ipairs(votes) do
		local failure = GetVoteFailure(session, vote, seen)

		if failure ~= nil then
			return failure
		end

		cost = cost + session.voteCosts[vote.votes]
	end

	for _, resolution in ipairs(session.resolutions) do
		if not seen[resolution.type] then
			return "Vote on every resolution. " .. resolution.type .. " has no vote."
		end
	end

	if cost > favor then
		return "These votes cost " .. cost .. " Favor, and you have " .. favor .. "."
	end

	return nil
end

-- As OnAccept; the target's place counts from 0.
local function RequestResolutionVote(playerID, vote)
	local P = PlayerOperations

	UI.RequestPlayerOperation(playerID, P.WORLD_CONGRESS_RESOLUTION_VOTE, {
		[P.PARAM_RESOLUTION_TYPE] = GameInfo.Resolutions[vote.type].Hash,
		[P.PARAM_WORLD_CONGRESS_VOTES] = vote.votes,
		[P.PARAM_RESOLUTION_OPTION] = SentientSystems_FindResolutionOption(vote.option).number,
		[P.PARAM_RESOLUTION_SELECTION] = vote.target - 1,
	})
end

-- As OnAccept, keyed by its sender and target.
local function RequestProposalVote(playerID, proposal, vote)
	local P = PlayerOperations
	local direction = vote.against and -1 or 1

	UI.RequestPlayerOperation(playerID, P.WORLD_CONGRESS_DISCUSSION_VOTE, {
		[P.PARAM_PLAYER_ONE] = proposal.sender,
		[P.PARAM_PLAYER_TWO] = proposal.targetID,
		[P.PARAM_WORLD_CONGRESS_VOTES] = vote.votes * direction,
	})
end

local function VoteInCongress(playerID, votes)
	local player = SentientSystems_GetPlayer(playerID)
	local turn = Game.GetCurrentGameTurn()

	if votedTurns[playerID] == turn then
		return "You already voted and ended turn " .. turn .. ". Wait for your next turn."
	end

	local session = SentientSystems_GetCongressSession(player)

	if session == nil then
		return "There is no World Congress session to vote in. The worldCongress choice lists one while its session is up."
	end

	local failure = GetVotesFailure(session, votes, player:GetFavor())

	if failure ~= nil then
		return failure
	end

	-- The screen sends the resolution votes first, then the proposal votes.
	for _, vote in ipairs(votes) do
		if FindResolution(session, vote.type) ~= nil then
			RequestResolutionVote(playerID, vote)
		end
	end

	for _, vote in ipairs(votes) do
		if FindResolution(session, vote.type) == nil then
			RequestProposalVote(playerID, FindProposal(session.proposals, vote.type, vote.target), vote)
		end
	end

	-- A proposal left out is an abstention; no player acts after voting.
	UI.RequestPlayerOperation(playerID, PlayerOperations.WORLD_CONGRESS_SUBMIT_TURN, {})
	SentientSystems_RequestEndTurn(playerID)
	votedTurns[playerID] = turn

	return nil
end

function SentientSystems_VoteInCongress(playerID, votes)
	return SentientSystems_RunAction("VoteInCongress", VoteInCongress, playerID, votes)
end

-- As OnToggleProposal.
local function GetAvailableProposalFailure(available, proposal, seen)
	if type(proposal) ~= "table" then
		return "Each proposal is a table with a type and a target."
	end

	local name = NameProposal(proposal.type, proposal.target)
	local entry = FindProposal(available, proposal.type, proposal.target)

	if entry == nil then
		return name .. " isn't a proposal you can make. Use one of " .. ListProposals(available) .. "."
	end

	if seen[name] then
		return "You proposed " .. name .. " twice. Propose each once."
	end

	seen[name] = true

	if entry.disabled then
		return "You can't propose " .. name .. " now. The worldCongress choice lists it as disabled."
	end

	return nil
end

-- As OnToggleProposal, which checks the Favor as each is ticked.
local function GetAvailableProposalsFailure(available, proposals, favor)
	if type(proposals) ~= "table" then
		return "The proposals are a list of tables, each with a type and a target."
	end

	local seen, cost = {}, 0

	for _, proposal in ipairs(proposals) do
		local failure = GetAvailableProposalFailure(available, proposal, seen)

		if failure ~= nil then
			return failure
		end

		cost = cost + FindProposal(available, proposal.type, proposal.target).cost
	end

	if cost > favor then
		return "These proposals cost " .. cost .. " Favor, and you have " .. favor .. "."
	end

	return nil
end

local function ProposeInCongress(playerID, proposals)
	local player = SentientSystems_GetPlayer(playerID)

	if Game.GetWorldCongress():IsInSession() then
		return "The World Congress is in session. Make proposals once it ends."
	end

	local available = SentientSystems_GetCongressAvailable(player)
	local failure = GetAvailableProposalsFailure(available, proposals, player:GetFavor())

	if failure ~= nil then
		return failure
	end

	local P = PlayerOperations

	-- Each ticked proposal sends its target and type, as OnAccept.
	for _, proposal in ipairs(proposals) do
		UI.RequestPlayerOperation(playerID, P.WORLD_CONGRESS_DISCUSSION_SELECTION, {
			[P.PARAM_OTHER_PLAYER] = FindProposal(available, proposal.type, proposal.target).targetID,
			[P.PARAM_DISCUSSION_TYPE] = GameInfo.Discussions[proposal.type].Hash,
		})
	end

	-- As ClosePopup, which clears the looked-at blocker.
	UI.RequestPlayerOperation(playerID, P.WORLD_CONGRESS_LOOKED_AT_AVAILABLE, {})

	return nil
end

-- An empty list only marks the congress as looked at.
function SentientSystems_ProposeInCongress(playerID, proposals)
	return SentientSystems_RunAction("ProposeInCongress", ProposeInCongress, playerID, proposals)
end
