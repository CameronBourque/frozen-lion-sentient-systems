-- Game starts: docs/design/agents/slot-type/game-modes.md#starts-and-loads

include("SentientSystemsAgents_PendingLoad")

local launching = false

-- A refused host or load opens no session, so nothing launches.
local function ExpectLaunch()
	launching = Network.IsInSession()
end

local function HostNewGame()
	Network.HostGame(ServerType.SERVER_TYPE_STEAM)
	ExpectLaunch()
end

-- Hosted as a new game is, so the agents keep their human seats.
local function LoadSavedGame(file)
	Network.LoadGame(file, ServerType.SERVER_TYPE_STEAM)
	ExpectLaunch()

	-- Or the next game hangs on it: docs/findings/lua/in-game-load.md
	if not launching then
		Network.LeaveGame()
	end
end

-- The menu resets the setup first: docs/findings/lua/in-game-load.md
local function FinishPendingLoad()
	local file = SentientSystems_TakePendingLoad()

	if file then
		-- Without it, the agents' seats load as computer players.
		GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
		LoadSavedGame(file)

		-- The lobby would take the setup for its own, and skip its changes.
		if not launching then
			GameConfiguration.SetToDefaults()
		end
	end
end

-- Other hosts and the load screen fire it too, so launch only our own.
local function LaunchStartedGame(event)
	if launching and event.Success and Network.IsInSession() then
		launching = false
		Network.LaunchGame()
	end
end

function SentientSystems_ListenForStarts()
	LuaEvents.SentientSystemsAgents_HostGame.Add(HostNewGame)
	LuaEvents.SentientSystemsAgents_LoadGame.Add(LoadSavedGame)
	LuaEvents.UpdateFiraxisLiveState.Add(FinishPendingLoad)
	Events.FinishedGameplayContentConfigure.Add(LaunchStartedGame)
end

function SentientSystems_StopListeningForStarts()
	LuaEvents.SentientSystemsAgents_HostGame.Remove(HostNewGame)
	LuaEvents.SentientSystemsAgents_LoadGame.Remove(LoadSavedGame)
	LuaEvents.UpdateFiraxisLiveState.Remove(FinishPendingLoad)
	Events.FinishedGameplayContentConfigure.Remove(LaunchStartedGame)
end
