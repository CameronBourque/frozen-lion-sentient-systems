-- Diplomacy, as the Intel Report: docs/findings/state/diplomacy.md

-- The alliance level at which the screen shows MAX in place of points.
local MAX_ALLIANCE_LEVEL = 3

-- The game counts alliance points in a multiple, which the screen divides.
local function ToPoints(amount)
	return amount / GlobalParameters.ALLIANCE_POINTS_MULTIPLIER
end

-- From the later denounce turn, plus one when the tie or order says.
local function GetDenounceTurnsLeft(playerID, otherID)
	local ours = Players[playerID]:GetDiplomacy():GetDenounceTurn(otherID)
	local theirs = Players[otherID]:GetDiplomacy():GetDenounceTurn(playerID)
	local firstIsOther = theirs >= ours
	local adjustment = ((firstIsOther and otherID > playerID) or (not firstIsOther and playerID > otherID)) and 1 or 0
	local limit = Game.GetGameDiplomacy():GetDenounceTimeLimit()

	return 1 + math.max(ours, theirs) + limit - Game.GetCurrentGameTurn() + adjustment
end

local function GetTurnsLeft(playerID, otherID, stateType)
	if stateType == "DIPLO_STATE_DENOUNCED" then
		return GetDenounceTurnsLeft(playerID, otherID)
	elseif stateType == "DIPLO_STATE_DECLARED_FRIEND" then
		local turn = Players[playerID]:GetDiplomacy():GetDeclaredFriendshipTurn(otherID)
		local limit = Game.GetGameDiplomacy():GetDenounceTimeLimit()

		return turn + limit - Game.GetCurrentGameTurn()
	end

	return nil
end

local function GetGovernment(other)
	local culture = other:GetCulture()
	local index = culture:GetCurrentGovernment()

	if index ~= -1 then
		return GameInfo.Governments[index].GovernmentType, nil
	elseif culture:IsInAnarchy() then
		return nil, culture:GetAnarchyEndTurn() - Game.GetCurrentGameTurn()
	end

	return nil, nil
end

local function GetAgreements(playerID, otherID)
	local mine = Players[playerID]:GetDiplomacy()
	local theirs = Players[otherID]:GetDiplomacy()
	local research = mine:GetResearchAgreementTech(otherID)

	return {
		delegation = { mine = mine:HasDelegationAt(otherID), theirs = theirs:HasDelegationAt(playerID) },
		embassy = { mine = mine:HasEmbassyAt(otherID), theirs = theirs:HasEmbassyAt(playerID) },
		openBorders = { received = mine:HasOpenBordersFrom(otherID), given = theirs:HasOpenBordersFrom(playerID) },
		defensivePact = mine:HasDefensivePact(otherID),
		researchAgreement = research ~= -1 and GameInfo.Technologies[research].TechnologyType or nil,
		jointWar = mine:IsFightingAnyJointWarWith(otherID),
	}
end

-- Needs Rise and Fall.
local function GetAlliance(playerID, otherID)
	local diplomacy = Players[playerID]:GetDiplomacy()

	if diplomacy.GetAllianceLevel == nil then
		return nil
	end

	local level = diplomacy:GetAllianceLevel(otherID)
	local alliance = { level = level }
	local type = diplomacy:GetAllianceType(otherID)

	if level >= MAX_ALLIANCE_LEVEL then
		alliance.max = true
	else
		alliance.points = ToPoints(diplomacy:GetAllianceTurnsThisLevel(otherID))
		alliance.pointsNeeded = ToPoints(diplomacy:GetAllianceTurnsToNextLevel(otherID))
	end

	if type ~= -1 then
		alliance.type = GameInfo.Alliances[type].AllianceType
		alliance.pointsPerTurn = ToPoints(diplomacy:GetAlliancePointsPerTurn(otherID))
		alliance.turnsUntilExpiration = diplomacy:GetAllianceTurnsUntilExpiration(otherID)
	end

	return alliance
end

-- The key the screen greys out for a reason it can't explain.
local UNKNOWN_REASON_KEY = "LOC_TOOLTIP_DIPLOMACY_UNKNOWN_REASON"

-- The first diplomatic state that is not between two major players.
local FIRST_MINOR_STATE = 7

-- Best reason first, as the Relationship tab lists them.
local function GetReasons(other, playerID)
	local unknownText = Locale.Lookup(UNKNOWN_REASON_KEY)
	local reasons = {}

	for _, modifier in ipairs(other:GetDiplomaticAI():GetDiplomaticModifiers(playerID) or {}) do
		if modifier.Score ~= 0 then
			local unknown = modifier.Text == UNKNOWN_REASON_KEY or modifier.Text == unknownText

			reasons[#reasons + 1] = {
				score = modifier.Score,
				text = not unknown and SentientSystems_LookupText(modifier.Text) or nil,
				unknown = unknown or nil,
			}
		end
	end

	table.sort(reasons, function(a, b)
		if a.score ~= b.score then
			return a.score > b.score
		end

		return (a.text or "") < (b.text or "")
	end)

	return reasons
end

local function CanSeeRandomAgendas(level)
	for row in GameInfo.Visibilities() do
		if row.Index <= level and row.RevealAgendas then
			return true
		end
	end

	return false
end

-- The historical agenda always shows; random ones need enough access.
local function GetAgendas(other, level)
	local types = other:GetAgendaTypes()
	local visible = CanSeeRandomAgendas(level)
	local list = {}

	for i, agendaType in ipairs(types) do
		if i == 1 or visible then
			local row = GameInfo.Agendas[agendaType]

			list[#list + 1] = {
				type = row.AgendaType,
				name = Locale.Lookup(row.Name),
				description = SentientSystems_LookupText(row.Description),
			}
		end
	end

	return { list = list, hidden = visible and 0 or math.max(#types - 1, 0) }
end

-- Positive when the player holds them; needs Gathering Storm.
local function GetGrievances(player, otherID)
	local diplomacy = player:GetDiplomacy()

	if diplomacy.GetGrievancesAgainst == nil then
		return nil
	end

	local game = Game.GetGameDiplomacy()
	local log = {}

	for _, entry in ipairs(game:GetGrievanceLogEntries(otherID, player:GetID())) do
		log[#log + 1] = {
			turn = entry.Turn,
			from = entry.Initiator,
			against = entry.Target,
			amount = entry.Amount,
			text = SentientSystems_CleanText(entry.Description),
		}
	end

	table.sort(log, function(a, b)
		return a.turn < b.turn
	end)

	return {
		balance = diplomacy:GetGrievancesAgainst(otherID),
		perTurn = game:GetGrievanceChangePerTurn(otherID, player:GetID()),
		log = log,
	}
end

-- Left out when neutral, as the Overview's Relationships row.
local function GetOthers(other, playerID)
	local list = {}

	for _, third in ipairs(PlayerManager.GetAliveMajors()) do
		local thirdID = third:GetID()

		if thirdID ~= playerID and thirdID ~= other:GetID()
			and other:GetDiplomacy():HasMet(thirdID) then
			local index = third:GetDiplomaticAI():GetDiplomaticStateIndex(other:GetID())
			local stateType = GameInfo.DiplomaticStates[index].StateType

			if index < FIRST_MINOR_STATE and stateType ~= "DIPLO_STATE_NEUTRAL" then
				list[#list + 1] = { player = thirdID, state = stateType }
			end
		end
	end

	return list
end

-- The turn of a denouncement that still counts, or nil.
local function GetActiveDenounceTurn(fromID, toID)
	local turn = Players[fromID]:GetDiplomacy():GetDenounceTurn(toID)
	local limit = Game.GetGameDiplomacy():GetDenounceTimeLimit()

	return turn ~= -1 and turn + limit >= Game.GetCurrentGameTurn() and turn or nil
end

-- A denouncement by the other side opens the wars with no wait.
local function GetDenounced(playerID, otherID)
	local mine = GetActiveDenounceTurn(playerID, otherID)
	local theirs = GetActiveDenounceTurn(otherID, playerID)

	if mine == nil and theirs == nil then
		return nil
	end

	local turnsLeft = theirs == nil and mine + SentientSystems_GetDenouncementWait() - Game.GetCurrentGameTurn() or 0

	return {
		mine = mine ~= nil or nil,
		theirs = theirs ~= nil or nil,
		turnsUntilWars = turnsLeft > 0 and turnsLeft or nil,
	}
end

-- The state is how they see the player, left out for a human.
local function GetEntry(player, other)
	local playerID, otherID = player:GetID(), other:GetID()
	local diplomacy = player:GetDiplomacy()
	local government, anarchyTurns = GetGovernment(other)
	local entry = {
		player = otherID,
		atWar = diplomacy:IsAtWarWith(otherID),
		access = { level = diplomacy:GetVisibilityOn(otherID) },
		government = government,
		anarchyTurns = anarchyTurns,
		agreements = GetAgreements(playerID, otherID),
		alliance = GetAlliance(playerID, otherID),
		grievances = GetGrievances(player, otherID),
		wars = SentientSystems_GetAllowedWars(player, otherID),
		denounced = GetDenounced(playerID, otherID),
		dealWaitsFor = SentientSystems_GetDealAnswerer(playerID, otherID),
		others = GetOthers(other, playerID),
		messages = SentientSystems_GetSessionMessages(playerID, otherID),
	}

	if #entry.wars == 0 then
		entry.wars = nil
	end

	if #entry.others == 0 then
		entry.others = nil
	end

	if #entry.messages == 0 then
		entry.messages = nil
	end

	entry.access.name = Locale.Lookup(GameInfo.Visibilities[entry.access.level].Name)

	if not PlayerConfigurations[otherID]:IsHuman() then
		local index = other:GetDiplomaticAI():GetDiplomaticStateIndex(playerID)
		local stateType = GameInfo.DiplomaticStates[index].StateType

		entry.state = stateType
		entry.turnsLeft = GetTurnsLeft(playerID, otherID, stateType)
		entry.relationship = { reasons = GetReasons(other, playerID) }
		entry.agendas = GetAgendas(other, entry.access.level)
	end

	return entry
end

function SentientSystems_GetDiplomacyState(player)
	local list = {}

	for _, other in ipairs(PlayerManager.GetAliveMajors()) do
		if other:GetID() ~= player:GetID() and player:GetDiplomacy():HasMet(other:GetID()) then
			list[#list + 1] = GetEntry(player, other)
		end
	end

	return list
end
