-- Kinds of war: docs/findings/actions/diplomacy/kinds-of-war.md

local ACTION_PREFIX = "DIPLOACTION_DECLARE_"
local REQUEST_TYPE = "NOTIFICATION_DIPLOMACY_SESSION"

-- WarTypes also has names that no player can declare, such as NO_WAR.
local function GetWarNames()
	local names = {}

	for name in pairs(WarTypes) do
		if GameInfo.DiplomaticActions[ACTION_PREFIX .. name] ~= nil then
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

	for _, name in ipairs(GetWarNames()) do
		if SentientSystems_IsWarAllowed(player, otherID, name) then
			wars[#wars + 1] = {
				type = name,
				grievances = hasGrievances and diplomacy:ComputeDOWWarmongerPoints(otherID, WarTypes[name]) or nil,
			}
		end
	end

	return wars
end

-- The turns that a player's own denouncement waits, by the longest kind.
function SentientSystems_GetDenouncementWait()
	local wait = 0

	for _, name in ipairs(GetWarNames()) do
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
