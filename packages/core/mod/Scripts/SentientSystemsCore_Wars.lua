-- Kinds of war: docs/findings/actions/diplomacy/kinds-of-war.md

local ACTION_PREFIX = "DIPLOACTION_DECLARE_"
local REQUEST_TYPE = "NOTIFICATION_DIPLOMACY_SESSION"

-- The diplomatic action of a kind of war, or nil for any other name.
function SentientSystems_GetWarAction(name)
	local actionType = ACTION_PREFIX .. name

	return WarTypes[name] ~= nil and GameInfo.DiplomaticActions[actionType] ~= nil and actionType or nil
end

-- WarTypes also has names that no player can declare, such as NO_WAR.
function SentientSystems_GetWarNames()
	local names = {}

	for name in pairs(WarTypes) do
		if SentientSystems_GetWarAction(name) ~= nil then
			names[#names + 1] = name
		end
	end

	table.sort(names)

	return names
end

function SentientSystems_IsWarAllowed(player, otherID, name)
	return (player:GetDiplomacy():IsDiplomaticActionValid(ACTION_PREFIX .. name, otherID, true))
end

-- The forecast is wrong for a city-state, so it is for major civs only.
function SentientSystems_GetAllowedWars(player, otherID)
	local diplomacy = player:GetDiplomacy()
	local hasGrievances = diplomacy.GetGrievancesAgainst ~= nil
	local wars = {}

	for _, name in ipairs(SentientSystems_GetWarNames()) do
		if SentientSystems_IsWarAllowed(player, otherID, name) then
			wars[#wars + 1] = {
				type = name,
				grievances = hasGrievances and diplomacy:ComputeDOWWarmongerPoints(otherID, WarTypes[name]) or nil,
			}
		end
	end

	return wars
end

-- The turn of a denouncement that still counts, or nil.
function SentientSystems_GetDenounceTurn(fromID, toID)
	local turn = Players[fromID]:GetDiplomacy():GetDenounceTurn(toID)
	local limit = Game.GetGameDiplomacy():GetDenounceTimeLimit()

	return turn ~= -1 and turn + limit >= Game.GetCurrentGameTurn() and turn or nil
end

-- The turns that a player's own denouncement waits, by the longest kind.
function SentientSystems_GetDenouncementWait()
	local wait = 0

	for _, name in ipairs(SentientSystems_GetWarNames()) do
		wait = math.max(wait, GameInfo.DiplomaticActions[ACTION_PREFIX .. name].DenouncementTurnsRequired)
	end

	return wait
end

local function HasDealToAnswer(playerID, otherID)
	for _, notificationID in ipairs(NotificationManager.GetList(playerID) or {}) do
		local notification = NotificationManager.Find(playerID, notificationID)

		if notification ~= nil and notification:GetTypeName() == REQUEST_TYPE
			and notification:GetValue("FromPlayer") == otherID
			and notification:GetValue("StatementType") == DiplomacyActionTypes.MAKE_DEAL then
			return true
		end
	end

	return false
end

-- With no notification, only the sender's side shows the deal.
function SentientSystems_GetDealAnswerer(playerID, otherID)
	local mine = DealManager.HasPendingDeal(playerID, otherID)
	local theirs = DealManager.HasPendingDeal(otherID, playerID)

	if not mine and not theirs then
		return nil
	end

	return (not mine or HasDealToAnswer(playerID, otherID)) and playerID or otherID
end
