-- Local seat: docs/design/agents/turn-loop/turn-signal.md#the-local-seat

-- A UI state can't move the seat: docs/findings/lua/computer-slots/kept-view.md
local function SetLocalPlayer(playerID)
	PlayerManager.SetLocalPlayerAndObserver(playerID)
end

-- New on each load, so no function of an earlier game stays.
ExposedMembers.SentientSystemsAgents = { setLocalPlayer = SetLocalPlayer }
