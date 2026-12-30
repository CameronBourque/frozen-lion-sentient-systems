-- Refused wars and denouncements: docs/design/core/mod/actions/deals.md

SentientSystems_Include("SentientSystemsCore_Wars")

local BAN_EFFECT = "EFFECT_ADJUST_BANNED_DIPLOMATIC_ACTIONS"
local CIVILIZATION_BAN_EFFECT = BAN_EFFECT .. "_SPECIFIC_CIVILIZATION"

-- The one kind with no conditions of its own.
local PLAIN_WAR = "SURPRISE_WAR"

local DENOUNCE = "DIPLOACTION_DENOUNCE"

-- Each reason starts with a line that only names the action.
local function GetGameReasons(playerID, otherID, name)
	local _, results = Players[playerID]:GetDiplomacy():IsDiplomaticActionValid(SentientSystems_GetWarAction(name), otherID, true)
	local reasons = SentientSystems_GetFailureReasons(results, "FailureReasons")

	for i, reason in ipairs(reasons) do
		reasons[i] = reason:match("^[^\n]*\n(.+)$") or reason
	end

	return reasons
end

local function Without(reasons, others)
	local known, list = {}, {}

	for _, reason in ipairs(others) do
		known[reason] = true
	end

	for _, reason in ipairs(reasons) do
		if not known[reason] then
			list[#list + 1] = reason
		end
	end

	return list
end

local function GetMissingDenouncement(playerID, otherID, row)
	if row.DenouncementTurnsRequired < 0 or SentientSystems_GetDenounceTurn(otherID, playerID) ~= nil then
		return nil
	end

	local turn = SentientSystems_GetDenounceTurn(playerID, otherID)

	if turn == nil then
		return "It needs a denouncement between you and player " .. otherID .. "."
	end

	local turnsLeft = turn + row.DenouncementTurnsRequired - Game.GetCurrentGameTurn()

	if turnsLeft <= 0 then
		return nil
	end

	return "Your denouncement needs " .. turnsLeft .. (turnsLeft == 1 and " more turn." or " more turns.")
end

-- The game's own text for what a kind needs, with no check of it.
local function GetCondition(name)
	local key = "LOC_CASUS_BELLI_" .. name .. "_DESCRIPTION"

	return Locale.HasTextKey(key) and "This kind of war needs this: " .. SentientSystems_LookupText(key) or nil
end

local function GetMissingCivic(playerID, row)
	local civic = row.InitiatorPrereqCivic and GameInfo.Civics[row.InitiatorPrereqCivic]

	if not civic or Players[playerID]:GetCulture():HasCivic(civic.Index) then
		return nil
	end

	return "It needs the civic " .. Locale.Lookup(civic.Name) .. ", which you don't have."
end

local function GetDealBlock(playerID, otherID)
	local answerer = SentientSystems_GetDealAnswerer(playerID, otherID)

	if answerer == nil then
		return nil
	elseif answerer == playerID then
		return "A deal from player " .. otherID .. " waits for your answer, and blocks wars and denouncements between you until then."
	end

	return "Your deal waits for player " .. otherID .. " to answer it, and blocks wars and denouncements between you until then."
end

-- An effect type for a modifier that is active for the player, or nil.
local function GetActiveEffect(modifierID, definition, playerID)
	local modifier = GameInfo.Modifiers[definition.Id]
	local row = modifier and GameInfo.DynamicModifiers[modifier.ModifierType]
	local effect = row and row.EffectType

	if effect ~= BAN_EFFECT and effect ~= CIVILIZATION_BAN_EFFECT then
		return nil
	end

	local isOurs = GameEffects.GetObjectsPlayerId(GameEffects.GetModifierOwner(modifierID)) == playerID

	return isOurs and GameEffects.GetModifierActive(modifierID) and effect or nil
end

-- Read from the game's modifiers, so any mod's ban counts.
local function GetBan(playerID, otherID, actionType, what)
	local otherType = PlayerConfigurations[otherID]:GetCivilizationTypeName()

	for _, modifierID in ipairs(GameEffects.GetModifiers()) do
		local definition = GameEffects.GetModifierDefinition(modifierID)
		local effect = GetActiveEffect(modifierID, definition, playerID)
		local arguments = effect and definition.Arguments

		if arguments and arguments.DiplomaticActionType == actionType then
			if effect == BAN_EFFECT and arguments.Banned == "1" then
				return "Your civilization is banned from " .. what .. "."
			elseif effect == CIVILIZATION_BAN_EFFECT and arguments.CivilizationType == otherType then
				return "A ban protects player " .. otherID .. "'s civilization from " .. what .. "."
			end
		end
	end

	return nil
end

-- The game stops at the first cause, so this adds the ones after it.
function SentientSystems_GetWarRefusal(playerID, otherID, name)
	if SentientSystems_IsWarAllowed(Players[playerID], otherID, name) then
		return nil
	end

	local actionType = SentientSystems_GetWarAction(name)
	local row = GameInfo.DiplomaticActions[actionType]
	local denouncement = GetMissingDenouncement(playerID, otherID, row)

	-- What stops any war, such as a recent peace.
	local general = GetGameReasons(playerID, otherID, PLAIN_WAR)
	local reasons = Without(GetGameReasons(playerID, otherID, name), general)
	local hasOwnReason = #reasons > 0

	if not hasOwnReason then
		reasons[#reasons + 1] = GetMissingCivic(playerID, row)
		reasons[#reasons + 1] = denouncement
	end

	for _, reason in ipairs(general) do
		reasons[#reasons + 1] = reason
	end

	reasons[#reasons + 1] = GetDealBlock(playerID, otherID)
	reasons[#reasons + 1] = GetBan(playerID, otherID, actionType, "this kind of war")

	if #reasons == 0 then
		reasons[1] = "The game refuses a " .. name .. " on player " .. otherID .. " now, and gives no reason."
	end

	-- The game checks the condition last, so it hasn't answered for it.
	if not hasOwnReason or denouncement ~= nil then
		reasons[#reasons + 1] = GetCondition(name)
	end

	return table.concat(reasons, " ")
end

local function IsFriendOrAlly(playerID, otherID)
	local diplomacy = Players[playerID]:GetDiplomacy()
	local turn = diplomacy:GetDeclaredFriendshipTurn(otherID)
	local limit = Game.GetGameDiplomacy():GetDenounceTimeLimit()
	local isFriend = turn ~= -1 and turn + limit >= Game.GetCurrentGameTurn()

	-- Alliance types need Rise and Fall.
	return isFriend or diplomacy.GetAllianceType ~= nil and diplomacy:GetAllianceType(otherID) ~= -1
end

-- The game gives no reasons: docs/findings/actions/diplomacy/denouncements.md
function SentientSystems_GetDenounceRefusal(playerID, otherID)
	if Players[playerID]:GetDiplomacy():IsDiplomaticActionValid(DENOUNCE, otherID, true) then
		return nil
	end

	local reasons = {}

	if ExposedMembers.SentientSystems.isAtWar(playerID, otherID) then
		reasons[#reasons + 1] = "You are at war with player " .. otherID .. "."
	end

	if IsFriendOrAlly(playerID, otherID) then
		reasons[#reasons + 1] = "Player " .. otherID .. " is your friend or ally."
	end

	if SentientSystems_GetDenounceTurn(playerID, otherID) ~= nil then
		reasons[#reasons + 1] = "You have already denounced player " .. otherID .. "."
	elseif SentientSystems_GetDenounceTurn(otherID, playerID) ~= nil then
		reasons[#reasons + 1] = "Player " .. otherID .. " has already denounced you, which counts for your wars too."
	end

	reasons[#reasons + 1] = GetDealBlock(playerID, otherID)
	reasons[#reasons + 1] = GetBan(playerID, otherID, DENOUNCE, "denouncements")

	if #reasons == 0 then
		return "The game refuses a denouncement of player " .. otherID .. " now, and gives no reason."
	end

	return table.concat(reasons, " ")
end
