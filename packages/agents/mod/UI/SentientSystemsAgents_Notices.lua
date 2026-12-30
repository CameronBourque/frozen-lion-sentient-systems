-- Notices to a person: docs/design/agents/deals-and-wars.md#denouncements

-- Lasts a turn: docs/findings/actions/diplomacy/denouncement-notices.md
local NOTICE_TYPE = "NOTIFICATION_DIPLO_FRIENDSHIP_EXPIRED"

local TITLE = "LOC_DIPLOMACY_DENOUNCE_NOTIFICATION_MESSAGE_INITIAL"
local TEXT = "LOC_DIPLOMACY_DENOUNCE_NOTIFICATION_SUMMARY_INITIAL"

local function IsPerson(playerID)
	local _, people = SentientSystems_GetMarkedSeats()

	for _, personID in ipairs(people) do
		if personID == playerID then
			return true
		end
	end

	return false
end

-- Core calls it inside an action, so it prints nothing.
function SentientSystems_NoteDenouncement(playerID, otherPlayerID)
	if not IsPerson(otherPlayerID) then
		return
	end

	NotificationManager.SendNotification(otherPlayerID, DB.MakeHash(NOTICE_TYPE), {
		Message = Locale.Lookup(TITLE),
		Summary = Locale.Lookup(TEXT, PlayerConfigurations[playerID]:GetNickName()),
		-- Or a second agent's notice would replace the first.
		AlwaysUnique = true,
	})
end
