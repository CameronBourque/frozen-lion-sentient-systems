-- Game starts: docs/design/agents/slot-type/game-modes.md#starts-and-loads

include("SentientSystemsAgents_PendingLoad")

local launching = false

-- A refused start opens no session.
local function TryStart(start, serverType)
	start(serverType)

	if Network.IsInSession() then
		return true
	end

	-- Else the next game hangs: docs/findings/lua/in-game-load.md
	Network.LeaveGame()

	return false
end

-- Keeps the lobby's choices: docs/findings/tuner/local-human-seats.md
local function TryLocalStart(start)
	GameConfiguration.SetGameMode(GameModeTypes.SINGLEPLAYER)

	if TryStart(start, ServerType.SERVER_TYPE_NONE) then
		return true
	end

	GameConfiguration.SetGameMode(GameModeTypes.INTERNET)

	return false
end

-- A local game launches by itself.
local function StartGame(start)
	launching = TryStart(start, ServerType.SERVER_TYPE_STEAM)

	return launching or TryLocalStart(start)
end

local function HostNewGame()
	StartGame(Network.HostGame)
end

local function LoadSavedGame(file)
	return StartGame(function(serverType)
		Network.LoadGame(file, serverType)
	end)
end

-- The menu resets the setup first: docs/findings/lua/in-game-load.md
local function FinishPendingLoad()
	local file = SentientSystems_TakePendingLoad()

	if file then
		-- Without it, the agents' seats load as computer players.
		GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)

		-- The lobby would take the setup for its own, and skip its changes.
		if not LoadSavedGame(file) then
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
