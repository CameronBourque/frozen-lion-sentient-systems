-- UI script and its lines: docs/design/core/mod/lines/README.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Game")
SentientSystems_Include("SentientSystemsCore_Checkpoints")
SentientSystems_Include("SentientSystemsCore_State")
SentientSystems_Include("SentientSystemsCore_Sessions")
SentientSystems_Include("SentientSystemsCore_Popups")
SentientSystems_Include("SentientSystemsCore_Events")
SentientSystems_Include("SentientSystemsCore_Choices")
SentientSystems_Include("SentientSystemsCore_Actions")
SentientSystems_Include("SentientSystemsCore_Placement")
SentientSystems_Include("SentientSystemsCore_TreesResearch")
SentientSystems_Include("SentientSystemsCore_TreesGovernors")
SentientSystems_Include("SentientSystemsCore_Metrics")
SentientSystems_Include("SentientSystemsCore_MetricsReplay")
SentientSystems_Include("SentientSystemsCore_CivilopediaSearch")
SentientSystems_Include("SentientSystemsCore_CivilopediaPage")
SentientSystems_Include("SentientSystemsCore_CivilopediaBrowse")

-- The id attribute in SentientSystemsCore.modinfo.
local MOD_ID = "5D4B5856-E71F-492C-A434-A0938AF49451"

-- Gameplay states have no Modding, so only a UI state reads the version.
function SentientSystems_GetVersion()
	local version = nil

	for _, mod in ipairs(Modding.GetActiveMods()) do
		if mod.Id:upper() == MOD_ID then
			version = Modding.GetModProperty(mod.Handle, "Version")
			break
		end
	end

	SentientSystems_Print("CORE_VERSION", version)

	return version
end

-- Off on each load: docs/design/architecture/agent-players.md#seat-claim
local isSeatClaimed = false

-- Made by the gameplay script: docs/design/architecture/agent-players.md
local shared = ExposedMembers.SentientSystems

shared.sendHeldRequest = SentientSystems_SendHeldRequest
shared.findSessionFromOther = SentientSystems_FindSessionFromOther
shared.closeSessions = SentientSystems_CloseSessions

function shared.isSeatClaimed()
	return isSeatClaimed
end

-- Every agent check uses this: docs/design/architecture/agent-players.md
local function GetAgentIDs()
	local agentPlayers = ExposedMembers.SentientSystems.agentPlayers

	return agentPlayers or (isSeatClaimed and { Game.GetLocalPlayer() }) or {}
end

local function IsAgentPlayer(player)
	for _, playerID in ipairs(GetAgentIDs()) do
		if playerID == player:GetID() then
			return true
		end
	end

	return false
end

local function IsAgentID(playerID)
	local player = Players[playerID]

	return player ~= nil and IsAgentPlayer(player)
end

-- An agent may take a person's seat later, so core keeps notes for both.
local function IsPersonOrAgentID(playerID)
	local player = Players[playerID]

	return player ~= nil and (player:IsHuman() or IsAgentPlayer(player))
end

-- Keys Options.lua sets in UserConfiguration from the Gameplay options.
local FAST_TURN_OPTIONS = { "QuickMovement", "QuickCombat" }

-- A value the game doesn't report prints nothing.
local function PrintOptionsOff()
	for _, option in ipairs(FAST_TURN_OPTIONS) do
		local value = UserConfiguration.GetValue(option)

		if value == false or value == 0 then
			SentientSystems_Print("OPTION_OFF", option)
		end
	end
end

-- Agents that are done: docs/design/core/mod/lines/turns.md#turn-events
local function IsDoneAgentID(playerID)
	return IsAgentID(playerID) and SentientSystems_IsAgentDone(playerID)
end

-- By player ID, how often its last turn to start again has done so.
local restarts = {}

local function GetRestartCount(playerID)
	local restart = restarts[playerID]

	return restart ~= nil and restart.turn == Game.GetCurrentGameTurn() and restart.count or 0
end

local function CountRestart(playerID)
	restarts[playerID] = { turn = Game.GetCurrentGameTurn(), count = GetRestartCount(playerID) + 1 }
end

-- The count tells one start of a turn from the next, on a resync too.
local function PrintAgentTurn(playerID)
	local count = GetRestartCount(playerID)

	PrintOptionsOff()

	if count > 0 then
		SentientSystems_Print("AGENT_TURN", playerID, Game.GetCurrentGameTurn(), "again", count)
	else
		SentientSystems_Print("AGENT_TURN", playerID, Game.GetCurrentGameTurn())
	end
end

-- isFirstTime is false when the game cancels the end of the turn.
local function OnPlayerTurnActivated(playerID, isFirstTime)
	if isFirstTime == false then
		CountRestart(playerID)
	end

	-- A move that stops short would cancel the next end of the turn too.
	if IsAgentID(playerID) then
		SentientSystems_CancelDeadMoves(playerID)
	end

	if IsDoneAgentID(playerID) then
		return
	end

	-- A run can stop before the game cancels the end of its turn.
	if IsPersonOrAgentID(playerID) then
		SentientSystems_ForgetEndTurn(playerID)
	end

	if IsAgentID(playerID) and Players[playerID]:IsAlive() then
		PrintAgentTurn(playerID)
	end
end

Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("OnPlayerTurnActivated", OnPlayerTurnActivated))

local function OnUnitMoveComplete(playerID, unitID)
	if IsAgentID(playerID) then
		SentientSystems_CancelDeadMove(playerID, unitID)
	end
end

Events.UnitMoveComplete.Add(SentientSystems_CatchErrors("OnUnitMoveComplete", OnUnitMoveComplete))

-- Session lines: docs/design/core/mod/lines/turns.md#session-signal
local function IsAgentSeatedAfterTurn(player)
	local playerID = player:GetID()

	return IsAgentPlayer(player) and player:IsAlive() and playerID == Game.GetLocalPlayer() and not SentientSystems_HasTurnToPlay(playerID)
end

-- Keeps a person's statements too: docs/design/core/mod/state.md
local function OnDiplomacyStatement(fromID, toID, statement)
	local player = Players[toID]

	if player == nil or not player:IsHuman() then
		return
	end

	SentientSystems_KeepStatement(fromID, toID, statement)

	if not IsAgentPlayer(player) then
		return
	end

	SentientSystems_CloseGoodbye(statement.SessionID)

	-- The round waits while a session is open.
	if SentientSystems_OpenStatements[statement.SessionID] ~= nil and IsAgentSeatedAfterTurn(player) then
		SentientSystems_Print("AGENT_SESSION", toID)
	end
end

Events.DiplomacyStatement.Add(SentientSystems_CatchErrors("OnDiplomacyStatement", OnDiplomacyStatement))
Events.DiplomacySessionClosed.Add(SentientSystems_CatchErrors("OnDiplomacySessionClosed", SentientSystems_ForgetSession))

local function PrintOpenSession(playerID)
	if IsAgentID(playerID) and IsAgentSeatedAfterTurn(Players[playerID]) and SentientSystems_HasOpenStatement(playerID) then
		SentientSystems_Print("AGENT_SESSION", playerID)
	end
end

-- Session lines: docs/design/core/mod/lines/turns.md#session-signal
Events.LocalPlayerChanged.Add(SentientSystems_CatchErrors("PrintOpenSession", PrintOpenSession))

-- The local player is the only player popups open for.
local function IsLocalAgent()
	return IsAgentID(Game.GetLocalPlayer())
end

Events.GameCoreEventPlaybackComplete.Add(SentientSystems_CatchErrors("OnGameCoreEventPlaybackComplete", SentientSystems_StopPopupCamera))

local function ClosePopups()
	if IsLocalAgent() then
		SentientSystems_ClosePopups()
	end
end

-- Also during a load, and the historic moment popup on UIIdle.
Events.GameCoreEventPublishComplete.Add(SentientSystems_CatchErrors("ClosePopups", ClosePopups))
Events.LoadScreenClose.Add(SentientSystems_CatchErrors("ClosePopups", ClosePopups))
Events.UIIdle.Add(SentientSystems_CatchErrors("ClosePopups", ClosePopups))

LuaEvents.OnRaisePopupInGame.Add(SentientSystems_CatchErrors("OnRaisePopupInGame", SentientSystems_NoteRaisedDialog))

-- The popup shows only for the local player.
local function OnUnitCaptured(ownerID, unitID, owningID, capturerID)
	if IsPersonOrAgentID(ownerID) then
		SentientSystems_NoteUnitLost(ownerID, capturerID)
	end

	if IsPersonOrAgentID(capturerID) then
		SentientSystems_NoteUnitCaptured(capturerID, ownerID)
	end
end

Events.UnitCaptured.Add(SentientSystems_CatchErrors("OnUnitCaptured", OnUnitCaptured))

local function OnPostTourismBomb(ownerID, unitID, x, y, resultID, tourism)
	if IsPersonOrAgentID(ownerID) then
		SentientSystems_NoteConcert(ownerID, unitID, resultID, tourism)
	end
end

Events.PostTourismBomb.Add(SentientSystems_CatchErrors("OnPostTourismBomb", OnPostTourismBomb))

local function OnGoodyHutReward(playerID, unitID, typeHash, subTypeHash)
	if IsPersonOrAgentID(playerID) then
		SentientSystems_NoteVillageReward(playerID, unitID, subTypeHash)
	end
end

Events.GoodyHutReward.Add(SentientSystems_CatchErrors("OnGoodyHutReward", OnGoodyHutReward))

-- Each popup keeps the switch in its own state, so each load resets it.
local function TurnOffTechAndCivicPopups()
	if IsLocalAgent() then
		LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups()
	end
end

Events.LoadGameViewStateDone.Add(SentientSystems_CatchErrors("TurnOffTechAndCivicPopups", TurnOffTechAndCivicPopups))

-- The bridge calls it: docs/design/architecture/agent-players.md#seat-claim
function SentientSystems_SetSeatClaim(isClaimed)
	local wasClaimed = isSeatClaimed

	isSeatClaimed = isClaimed

	if isClaimed and IsLocalAgent() then
		SentientSystems_CloseGoodbyes(Game.GetLocalPlayer())
		ClosePopups()
		TurnOffTechAndCivicPopups()
	elseif wasClaimed and not IsLocalAgent() then
		LuaEvents.TutorialUIRoot_EnableTechAndCivicPopups()
	end
end

-- A game with no agent player at all prints nothing.
local function PrintNoAgentsLeft(defeatedID)
	local hasAgent = false

	for _, playerID in ipairs(GetAgentIDs()) do
		local player = Players[playerID]

		if player ~= nil then
			if playerID ~= defeatedID and player:IsAlive() then
				return
			end

			hasAgent = true
		end
	end

	if hasAgent then
		SentientSystems_Print("NO_AGENTS_LEFT", Game.GetCurrentGameTurn())
	end
end

-- After a load the turn event may not fire, so resync.
function SentientSystems_Resync()
	for _, player in ipairs(PlayerManager.GetAlive()) do
		if IsAgentPlayer(player) and SentientSystems_HasTurnToPlay(player:GetID()) then
			PrintAgentTurn(player:GetID())
		else
			PrintOpenSession(player:GetID())
		end
	end

	PrintNoAgentsLeft()
end

-- The tuner doesn't run commands until the click.
local function OnLoadGameViewStateDone()
	SentientSystems_Print("LOAD_READY", GameConfiguration.IsSavedGame() and "saved" or "new")
end

Events.LoadGameViewStateDone.Add(SentientSystems_CatchErrors("OnLoadGameViewStateDone", OnLoadGameViewStateDone))

-- The socket resets after the click; the line arrives first.
local function OnLoadScreenClose()
	SentientSystems_Print("GAME_READY", Game.GetCurrentGameTurn())
end

Events.LoadScreenClose.Add(SentientSystems_CatchErrors("OnLoadScreenClose", OnLoadScreenClose))

-- The flag stays on through the load, so turn it off.
local function TurnOffAutoStart()
	Automation.SetAutoStartEnabled(false)
end

Events.LoadScreenClose.Add(SentientSystems_CatchErrors("TurnOffAutoStart", TurnOffAutoStart))

-- No mod Lua runs in the front end, so this is the only exit sign.
local function OnExitToMainMenu()
	SentientSystems_Print("GAME_EXIT", Game.GetCurrentGameTurn())
end

Events.ExitToMainMenu.Add(SentientSystems_CatchErrors("OnExitToMainMenu", OnExitToMainMenu))

-- A city-state has a team of its own.
local function GetTeamPlayerIDs(team)
	local ids = {}

	for _, player in ipairs(PlayerManager.GetAlive()) do
		if player:GetTeam() == team then
			ids[#ids + 1] = player:GetID()
		end
	end

	return ids
end

-- As OnTeamVictory in EndGameMenu.lua.
local function OnTeamVictory(team, victory)
	local row = GameInfo.Victories[victory]
	local victoryType = row and row.VictoryType or "VICTORY_DEFAULT"

	local args = GetTeamPlayerIDs(team)

	-- Caught here, so the line still comes and the run stops.
	SentientSystems_CatchErrors("UseCheckpoint", function()
		local won, nextID = SentientSystems_UseCheckpoint()

		if won ~= nil then
			args[#args + 1] = "checkpoint"
			args[#args + 1] = won
			args[#args + 1] = nextID
		end
	end)()

	SentientSystems_Print("GAME_OVER", Game.GetCurrentGameTurn(), victoryType, unpack(args))
end

Events.TeamVictory.Add(SentientSystems_CatchErrors("OnTeamVictory", OnTeamVictory))

-- As OnPlayerDefeat in EndGameMenu.lua.
local function OnPlayerDefeat(playerID, defeat)
	if IsAgentID(playerID) then
		local row = GameInfo.Defeats[defeat]
		local defeatType = row and row.DefeatType or "DEFEAT_DEFAULT"

		SentientSystems_Print("AGENT_DEFEATED", playerID, Game.GetCurrentGameTurn(), defeatType)
		PrintNoAgentsLeft(playerID)
	end
end

Events.PlayerDefeat.Add(SentientSystems_CatchErrors("OnPlayerDefeat", OnPlayerDefeat))

-- As the script loads, before a loaded autosave can autosave again.
SentientSystems_CatchErrors("StartCheckpoints", SentientSystems_StartCheckpoints)()
Events.SaveComplete.Add(SentientSystems_CatchErrors("RenewCheckpointAfterSave", SentientSystems_RenewCheckpointAfterSave))

-- Also after a live reload, so the log shows where the core mod started.
SentientSystems_Print("CORE_LOADED", ContextPtr:GetID())
