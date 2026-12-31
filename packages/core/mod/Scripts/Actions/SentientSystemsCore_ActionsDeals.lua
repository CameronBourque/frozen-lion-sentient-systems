-- Deals, sessions, and wars: docs/design/core/mod/actions/deals.md

SentientSystems_Include("SentientSystemsCore_Game")
SentientSystems_Include("SentientSystemsCore_StateProposals")
SentientSystems_Include("SentientSystemsCore_StateSessions")
SentientSystems_Include("SentientSystemsCore_DiplomacyRefusals")

local CITY_STATE_WAR = "SURPRISE_WAR"

-- As OnProposeOrAcceptDeal in DiplomacyDealView.lua, from its copy.
local function AcceptDeal(playerID, otherPlayerID, deal)
	deal:Validate()

	if not deal:IsValid() then
		return "The deal from player " .. otherPlayerID .. " is no longer valid. Reject it."
	end

	DealManager.CopyIncomingToOutgoingWorkingDeal(playerID, otherPlayerID)
	DealManager.SendWorkingDeal(DealProposalAction.ACCEPTED, playerID, otherPlayerID)

	return nil
end

-- As OnRefuseDeal and ExitConversationMode in the diplomacy views.
local function RespondToDeal(playerID, otherPlayerID, accept)
	SentientSystems_GetPlayer(playerID)
	SentientSystems_GetPlayer(otherPlayerID)

	local deal, sessionID = SentientSystems_GetProposedDeal(playerID, otherPlayerID)

	if deal == nil then
		return "Player " .. otherPlayerID .. " has no deal waiting for you. The proposals section lists the deals put to you."
	end

	if accept then
		local failure = AcceptDeal(playerID, otherPlayerID, deal)

		if failure ~= nil then
			return failure
		end
	else
		DiplomacyManager.AddResponse(sessionID, playerID, "NEGATIVE")
	end

	DiplomacyManager.CloseSession(sessionID)

	return nil
end

function SentientSystems_RespondToDeal(playerID, otherPlayerID, accept)
	return SentientSystems_RunAction("RespondToDeal", RespondToDeal, playerID, otherPlayerID, accept)
end

-- As OnSelectConversationDiplomacyStatement in DiplomacyActionView.lua.
local RESPONSES = {
	CHOICE_POSITIVE = "POSITIVE",
	CHOICE_NEGATIVE = "NEGATIVE",
	CHOICE_IGNORE = "RESPONSE_IGNORE",
	CHOICE_STOP_ASKING = "REJECTED_PERMANENT",
}

local function FindSessionOption(options, key)
	for _, option in ipairs(options) do
		if option.key == key then
			return option
		end
	end

	return nil
end

local function GetOptionKeys(options)
	local keys = {}

	for i, option in ipairs(options) do
		keys[i] = option.key
	end

	return table.concat(keys, ", ")
end

-- The sessions section's checks, so they match what the agent read.
local function GetSessionFailure(playerID, otherPlayerID, entry, option)
	local who = "Player " .. otherPlayerID

	if entry == nil and SentientSystems_GetProposedDeal(playerID, otherPlayerID) ~= nil then
		return who .. "'s session holds a deal. Answer it with the deal response."
	end

	if entry == nil then
		return who .. " has no leader screen open with you. The sessions section lists them."
	end

	if entry.queued then
		return who .. "'s session waits behind another one. Answer that one first."
	end

	if entry.unknown then
		return option ~= SENTIENTSYSTEMS_GOODBYE and "The core mod didn't see what " .. who:lower() .. " said, so only " .. SENTIENTSYSTEMS_GOODBYE .. " can answer it." or nil
	end

	local found = FindSessionOption(entry.options, option)

	if found == nil then
		return who .. "'s session doesn't offer " .. tostring(option) .. ". It offers " .. GetOptionKeys(entry.options) .. "."
	end

	if found.disabled ~= nil then
		return tostring(option) .. " is disabled: " .. found.disabled
	end

	return nil
end

-- A response can lead to another statement in the same session.
local function RespondToSession(playerID, otherPlayerID, option)
	local player = SentientSystems_GetPlayer(playerID)

	SentientSystems_GetPlayer(otherPlayerID)

	local entry, sessionID = SentientSystems_GetSessionEntry(player, otherPlayerID)
	local failure = GetSessionFailure(playerID, otherPlayerID, entry, option)

	if failure ~= nil then
		return failure
	end

	if option == SENTIENTSYSTEMS_GOODBYE then
		DiplomacyManager.CloseSession(sessionID)
	else
		DiplomacyManager.AddResponse(sessionID, playerID, RESPONSES[option] or option)
	end

	return nil
end

function SentientSystems_RespondToSession(playerID, otherPlayerID, option)
	return SentientSystems_RunAction("RespondToSession", RespondToSession, playerID, otherPlayerID, option)
end

-- An agent with a turn left to play answers in it.
local function CloseSessions(playerID)
	local closed = {}

	if SentientSystems_HasTurnToPlay(playerID) then
		return nil, { closed = closed }
	end

	for otherID = 0, 63 do
		local sessionID = SentientSystems_FindSession(playerID, otherID)

		if sessionID ~= nil then
			DiplomacyManager.CloseSession(sessionID)
			closed[#closed + 1] = otherID
		end
	end

	return nil, { closed = closed }
end

function SentientSystems_CloseSessions(playerID)
	return SentientSystems_RunAction("CloseSessions", CloseSessions, playerID)
end

-- The one whose statement the mod saw, since the others wait behind it.
local function FindSeenSession(playerID)
	for _, statement in pairs(SentientSystems_OpenStatements) do
		if statement.to == playerID and SentientSystems_GetOpenStatement(playerID, statement.from) ~= nil then
			return statement.from
		end
	end

	return nil
end

local function GetAnswerFirstFailure(playerID, otherID)
	if otherID == nil then
		return nil
	end

	if SentientSystems_GetProposedDeal(playerID, otherID) ~= nil then
		return "Player " .. otherID .. " has a deal waiting for you. Answer it with the deal response first."
	end

	return "Player " .. otherID .. " has a leader screen open with you. Answer it with the session response first."
end

-- For the end turn, which any open session holds up.
function SentientSystems_GetOpenSessionFailure(playerID)
	return GetAnswerFirstFailure(playerID, FindSeenSession(playerID) or SentientSystems_FindOpenSession(playerID))
end

-- For the other actions, which only a session to answer holds up.
function SentientSystems_GetWaitingSessionFailure(playerID)
	return GetAnswerFirstFailure(playerID, FindSeenSession(playerID) or SentientSystems_FindSessionFromOther(playerID))
end

-- The war popup tells a city-state from a major civ by its level.
local function IsCityState(playerID)
	local level = PlayerConfigurations[playerID]:GetCivilizationLevelTypeID()

	return level ~= CivilizationLevelTypes.CIVILIZATION_LEVEL_FULL_CIV
end

-- As DiplomacySupport_RemoveInvalidSelections in its support file.
local function GetActionFailure(diplomacy, actionType, otherPlayerID, fallback)
	local valid, results = diplomacy:IsDiplomaticActionValid(actionType, otherPlayerID, true)

	if valid then
		return nil
	end

	return SentientSystems_GetFailureReasons(results, "FailureReasons", " ") or fallback
end

-- The game's check gives no reason for a player already at war.
local function GetWarFailure(playerID, otherPlayerID, warName)
	if SentientSystems_GetWarAction(warName) == nil then
		return warName .. " isn't a kind of war. Use " .. table.concat(SentientSystems_GetWarNames(), ", ") .. "."
	end

	if not SentientSystems_HasMet(playerID, otherPlayerID) then
		return "You haven't met player " .. otherPlayerID .. "."
	end

	if ExposedMembers.SentientSystems.isAtWar(playerID, otherPlayerID) then
		return "You are already at war with player " .. otherPlayerID .. "."
	end

	if IsCityState(otherPlayerID) and warName ~= CITY_STATE_WAR then
		return "Player " .. otherPlayerID .. " is a city-state, which takes only a " .. CITY_STATE_WAR .. "."
	end

	return SentientSystems_GetWarRefusal(playerID, otherPlayerID, warName)
end

local function GetPlayerPairParams(playerID, otherPlayerID)
	local P = PlayerOperations

	return { [P.PARAM_PLAYER_ONE] = playerID, [P.PARAM_PLAYER_TWO] = otherPlayerID }
end

-- The gameplay call takes a kind of war, and needs no local seat.
local function DeclareWar(playerID, otherPlayerID, warName)
	SentientSystems_GetPlayer(playerID)
	SentientSystems_GetPlayer(otherPlayerID)

	local failure = GetWarFailure(playerID, otherPlayerID, warName)

	if failure ~= nil then
		return failure
	end

	ExposedMembers.SentientSystems.declareWar(playerID, otherPlayerID, WarTypes[warName])

	return nil
end

function SentientSystems_DeclareWar(playerID, otherPlayerID, warName)
	return SentientSystems_RunAction("DeclareWar", DeclareWar, playerID, otherPlayerID, warName)
end

-- The game's check would allow a city-state, which no screen offers.
local function GetDenounceFailure(playerID, otherPlayerID)
	if not SentientSystems_HasMet(playerID, otherPlayerID) then
		return "You haven't met player " .. otherPlayerID .. "."
	end

	if IsCityState(otherPlayerID) then
		return "Player " .. otherPlayerID .. " is a city-state, which you can't denounce."
	end

	return SentientSystems_GetDenounceRefusal(playerID, otherPlayerID)
end

-- Or else the game drops it: docs/design/core/mod/actions/denounce.md
local function CanDenounceNow(otherPlayerID)
	local canDenounceAnyone = ExposedMembers.SentientSystems.canDenounceAnyone

	return otherPlayerID == Game.GetLocalPlayer() or canDenounceAnyone ~= nil and canDenounceAnyone()
end

local function Denounce(playerID, otherPlayerID)
	SentientSystems_GetPlayer(playerID)
	SentientSystems_GetPlayer(otherPlayerID)

	local failure = GetDenounceFailure(playerID, otherPlayerID)

	if failure ~= nil then
		return failure
	end

	if not CanDenounceNow(otherPlayerID) and SentientSystems_HoldRequest("Denounce", playerID, otherPlayerID) then
		return nil, { held = true }
	end

	DiplomacyManager.SendAction(playerID, otherPlayerID, DiplomacyActionTypes.DENOUNCE, {})

	local noteDenouncement = ExposedMembers.SentientSystems.noteDenouncement

	if noteDenouncement ~= nil then
		noteDenouncement(playerID, otherPlayerID)
	end

	return nil
end

SentientSystems_AddHeldAction("Denounce", Denounce, function(otherPlayerID)
	return "denouncement of player " .. otherPlayerID
end)

function SentientSystems_Denounce(playerID, otherPlayerID)
	return SentientSystems_RunAction("Denounce", Denounce, playerID, otherPlayerID)
end

-- The city-state screen checks CanMakePeaceWith, with no game reason.
local function GetPeaceFailure(playerID, otherPlayerID)
	local diplomacy = Players[playerID]:GetDiplomacy()

	if not SentientSystems_HasMet(playerID, otherPlayerID) then
		return "You haven't met player " .. otherPlayerID .. "."
	end

	if not diplomacy:IsAtWarWith(otherPlayerID) then
		return "You aren't at war with player " .. otherPlayerID .. "."
	end

	local fallback = "The game doesn't allow peace with player " .. otherPlayerID .. " now."

	if not IsCityState(otherPlayerID) then
		return GetActionFailure(diplomacy, "DIPLOACTION_MAKE_PEACE", otherPlayerID, fallback)
	end

	if not diplomacy:CanMakePeaceWith(otherPlayerID) then
		return fallback .. " A city-state makes peace only some turns after the war began, and not while you are at war with its suzerain."
	end

	return nil
end

-- As OnSelectInitialDiplomacyStatement; validating adds the other side.
local function SetPeaceDeal(playerID, otherPlayerID)
	DealManager.ClearWorkingDeal(DealDirection.OUTGOING, playerID, otherPlayerID)

	local deal = DealManager.GetWorkingDeal(DealDirection.OUTGOING, playerID, otherPlayerID)
	local item = deal:AddItemOfType(DealItemTypes.AGREEMENTS, playerID)

	item:SetSubType(DealAgreementTypes.MAKE_PEACE)
	item:SetLocked(true)
	deal:Validate()
end

-- An AI answers after the call, so this says only it went out.
local function ProposePeace(playerID, otherPlayerID)
	SentientSystems_GetPlayer(playerID)
	SentientSystems_GetPlayer(otherPlayerID)

	local failure = GetPeaceFailure(playerID, otherPlayerID)

	if failure ~= nil then
		return failure
	end

	if IsCityState(otherPlayerID) then
		UI.RequestPlayerOperation(playerID, PlayerOperations.DIPLOMACY_MAKE_PEACE, GetPlayerPairParams(playerID, otherPlayerID))

		return nil
	end

	if SentientSystems_HoldRequest("ProposePeace", playerID, otherPlayerID) then
		return nil, { held = true }
	end

	SetPeaceDeal(playerID, otherPlayerID)
	DiplomacyManager.RequestSession(playerID, otherPlayerID, "MAKE_DEAL")
	DealManager.SendWorkingDeal(DealProposalAction.PROPOSED, playerID, otherPlayerID)
	DiplomacyManager.CloseSession(DiplomacyManager.FindOpenSessionID(playerID, otherPlayerID))

	return nil
end

SentientSystems_AddHeldAction("ProposePeace", ProposePeace, function(otherPlayerID)
	return "peace offer to player " .. otherPlayerID
end)

function SentientSystems_ProposePeace(playerID, otherPlayerID)
	return SentientSystems_RunAction("ProposePeace", ProposePeace, playerID, otherPlayerID)
end

local function GetPeaceResult(playerID, otherPlayerID)
	if SentientSystems_GetPlayer(playerID):GetDiplomacy():IsAtWarWith(otherPlayerID) then
		return "Player " .. otherPlayerID .. " hasn't accepted peace. You are still at war."
	end

	return nil
end

-- The bridge reads it after a proposal of peace.
function SentientSystems_GetPeaceResult(playerID, otherPlayerID)
	return SentientSystems_RunAction("GetPeaceResult", GetPeaceResult, playerID, otherPlayerID)
end
