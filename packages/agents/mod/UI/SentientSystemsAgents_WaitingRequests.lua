-- Requests: docs/design/agents/turn-loop/turn-ends.md#waiting-requests

local REQUEST_TYPE = "NOTIFICATION_DIPLOMACY_SESSION"

-- A session opens within two: docs/design/agents/turn-loop/turn-ends.md
local MAX_BATCHES = 10

-- The batches of game events left for a request to open its session in.
local batchesLeft = 0

-- By player ID and notification ID, since one can open nothing and stay.
local triedRequests = {}

local function FindNextRequest(playerID)
	local tried = triedRequests[playerID] or {}

	for _, notificationID in ipairs(NotificationManager.GetList(playerID) or {}) do
		local notification = NotificationManager.Find(playerID, notificationID)

		if notification ~= nil and notification:GetTypeName() == REQUEST_TYPE
			and not notification:IsDismissed() and not tried[notificationID] then
			return notificationID, notification
		end
	end

	return nil
end

local function OpenNextRequest(playerID)
	local notificationID, notification = FindNextRequest(playerID)

	if notificationID == nil then
		return false
	end

	triedRequests[playerID] = triedRequests[playerID] or {}
	triedRequests[playerID][notificationID] = true
	batchesLeft = MAX_BATCHES
	notification:Activate(true)

	return true
end

-- Runs on each batch of game events, until it returns false.
function SentientSystems_AnswerRequests(playerID)
	local core = ExposedMembers.SentientSystems
	local isPlayed = core.isSeatClaimed()

	if core.findSessionFromOther(playerID) ~= nil then
		batchesLeft = 0

		-- With no one to answer, the round would wait for good.
		if not isPlayed then
			core.closeSessions(playerID)
		end

		return true
	end

	if batchesLeft > 0 then
		batchesLeft = batchesLeft - 1

		return true
	end

	return isPlayed and OpenNextRequest(playerID)
end
