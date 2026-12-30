-- Local seat: docs/design/agents/turn-loop/turn-ends.md#the-local-seat

local shared = {}

-- A UI state can't move the seat: docs/findings/lua/computer-slots/kept-view.md
function shared.moveSeat(playerID, viewerID)
	shared.viewerID = viewerID
	PlayerManager.SetLocalPlayerAndObserver(playerID)
	PlayerManager.SetLocalObserverTo(viewerID)
end

-- New on each load, so nothing of an earlier game stays.
ExposedMembers.SentientSystemsAgents = shared
