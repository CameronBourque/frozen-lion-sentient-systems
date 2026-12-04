-- The core mod's UI script. It runs in its own UI Lua state, where the request
-- functions work.

include("SentientSystemsCore_Common")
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

-- Prints "[SENTIENTSYSTEMS] CORE_VERSION <version>" and returns the version.
-- The version comes from <Properties><Version> in the .modinfo. Gameplay states
-- have no Modding, so only a UI state can read it.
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

-- Whether an agent plays this player. Every turn check goes through here. For
-- now agents play the human slots. Later an agent can play any slot, human or
-- AI, and only this check changes.
local function IsAgentPlayer(player)
	return player:IsHuman()
end

-- Whether an agent plays the player with the ID, which may be no player.
local function IsAgentID(playerID)
	local player = Players[playerID]

	return player ~= nil and IsAgentPlayer(player)
end

-- The options that slow an agent's turn when they're off. Each is a key that
-- Options.lua sets in UserConfiguration from the Gameplay options.
local FAST_TURN_OPTIONS = { "QuickMovement", "QuickCombat" }

-- Prints "[SENTIENTSYSTEMS] OPTION_OFF <option>" for each fast turn option
-- that's off. A value the game doesn't report prints nothing.
local function PrintOptionsOff()
	for _, option in ipairs(FAST_TURN_OPTIONS) do
		local value = UserConfiguration.GetValue(option)

		if value == false or value == 0 then
			SentientSystems_Print("OPTION_OFF", option)
		end
	end
end

-- Prints the turn signal, "[SENTIENTSYSTEMS] AGENT_TURN <playerID> <turn>",
-- when an agent player's turn starts, after a line for each fast turn option
-- that's off. It also forgets the end turn request, and cancels the moves that
-- no path reaches. isFirstTime is false when the event fires again for a turn
-- that already started, as it does when the game cancels the end of the turn.
-- Then the line ends with "again".
local function OnPlayerTurnActivated(playerID, isFirstTime)
	if IsAgentID(playerID) then
		SentientSystems_ForgetEndTurn()
		SentientSystems_CancelDeadMoves(playerID)
		PrintOptionsOff()

		if isFirstTime == false then
			SentientSystems_Print("AGENT_TURN", playerID, Game.GetCurrentGameTurn(), "again")
		else
			SentientSystems_Print("AGENT_TURN", playerID, Game.GetCurrentGameTurn())
		end
	end
end

Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("OnPlayerTurnActivated", OnPlayerTurnActivated))

local function OnUnitMoveComplete(playerID, unitID)
	if IsAgentID(playerID) then
		SentientSystems_CancelDeadMove(playerID, unitID)
	end
end

Events.UnitMoveComplete.Add(SentientSystems_CatchErrors("OnUnitMoveComplete", OnUnitMoveComplete))

-- Closes a session that offers an agent player only a goodbye, and remembers
-- the statement of any other. The AI turns wait while a session is open, and
-- no one is at the leader screen. A session left open outside the agent's turn
-- prints "[SENTIENTSYSTEMS] AGENT_SESSION <playerID>", so the bridge has the
-- agent answer it. During the agent's turn, the running turn answers it.
local function OnDiplomacyStatement(fromID, toID, statement)
	if not IsAgentID(toID) then
		return
	end

	SentientSystems_HandleStatement(fromID, toID, statement)

	if SentientSystems_OpenStatements[statement.SessionID] ~= nil and not Players[toID]:IsTurnActive() then
		SentientSystems_Print("AGENT_SESSION", toID)
	end
end

Events.DiplomacyStatement.Add(SentientSystems_CatchErrors("OnDiplomacyStatement", OnDiplomacyStatement))
Events.DiplomacySessionClosed.Add(SentientSystems_CatchErrors("OnDiplomacySessionClosed", SentientSystems_ForgetSession))

-- Whether an agent plays the local player, the only player popups open for.
local function IsLocalAgent()
	return IsAgentID(Game.GetLocalPlayer())
end

Events.GameCoreEventPlaybackComplete.Add(SentientSystems_CatchErrors("OnGameCoreEventPlaybackComplete", SentientSystems_StopPopupCamera))

local function ClosePopups()
	if IsLocalAgent() then
		SentientSystems_ClosePopups()
	end
end

-- A popup can open from a notification during a load too, before any batch
-- ends, and the historic moment popup from its own queue on UIIdle.
Events.GameCoreEventPublishComplete.Add(SentientSystems_CatchErrors("ClosePopups", ClosePopups))
Events.LoadScreenClose.Add(SentientSystems_CatchErrors("ClosePopups", ClosePopups))
Events.UIIdle.Add(SentientSystems_CatchErrors("ClosePopups", ClosePopups))

local function OnRaisePopupInGame(id)
	if IsLocalAgent() then
		SentientSystems_NoteRaisedDialog(id)
	end
end

LuaEvents.OnRaisePopupInGame.Add(SentientSystems_CatchErrors("OnRaisePopupInGame", OnRaisePopupInGame))

-- Keeps what the unit captured popup would show, for each agent player on
-- either side. The popup shows only for the local player.
local function OnUnitCaptured(ownerID, unitID, owningID, capturerID)
	if IsAgentID(ownerID) then
		SentientSystems_NoteUnitLost(ownerID, capturerID)
	end

	if IsAgentID(capturerID) then
		SentientSystems_NoteUnitCaptured(capturerID, ownerID)
	end
end

Events.UnitCaptured.Add(SentientSystems_CatchErrors("OnUnitCaptured", OnUnitCaptured))

local function OnPostTourismBomb(ownerID, unitID, x, y, resultID, tourism)
	if IsAgentID(ownerID) then
		SentientSystems_NoteConcert(ownerID, unitID, resultID, tourism)
	end
end

Events.PostTourismBomb.Add(SentientSystems_CatchErrors("OnPostTourismBomb", OnPostTourismBomb))

local function OnGoodyHutReward(playerID, unitID, typeHash, subTypeHash)
	if IsAgentID(playerID) then
		SentientSystems_NoteVillageReward(playerID, unitID, subTypeHash)
	end
end

Events.GoodyHutReward.Add(SentientSystems_CatchErrors("OnGoodyHutReward", OnGoodyHutReward))

-- Turns off the tech, civic, and boost popups for an agent player, as the
-- tutorial does. Each popup keeps the switch in its own Lua state, so each load
-- turns them back on. They open only from notifications, after the load.
local function TurnOffTechAndCivicPopups()
	if IsLocalAgent() then
		LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups()
	end
end

Events.LoadGameViewStateDone.Add(SentientSystems_CatchErrors("TurnOffTechAndCivicPopups", TurnOffTechAndCivicPopups))

-- Prints the turn signal again for each agent player whose turn is active now,
-- after the lines for the fast turn options that are off, so a bridge that
-- connects in the middle of a turn learns of it. After a load, the turn event
-- may not fire, and this is the only turn start the bridge sees. Between turns
-- or during AI turns, it prints the session signal for each agent player with a
-- leader screen waiting on it, and nothing for the rest.
-- PlayerManager.GetAlive() lists every living player, AI and city-states too,
-- so the loop needs no change when agents can play other slots.
function SentientSystems_Resync()
	for _, player in ipairs(PlayerManager.GetAlive()) do
		if IsAgentPlayer(player) and player:IsTurnActive() then
			PrintOptionsOff()
			SentientSystems_Print("AGENT_TURN", player:GetID(), Game.GetCurrentGameTurn())
		elseif IsAgentPlayer(player) and SentientSystems_HasOpenStatement(player:GetID()) then
			SentientSystems_Print("AGENT_SESSION", player:GetID())
		end
	end
end

-- Prints "[SENTIENTSYSTEMS] LOAD_READY" when the loading screen shows its
-- button. The tuner carries the line, but doesn't run commands until the click.
-- In games that click the button for the player, such as hotseat, the click
-- follows at once.
local function OnLoadGameViewStateDone()
	SentientSystems_Print("LOAD_READY")
end

Events.LoadGameViewStateDone.Add(SentientSystems_CatchErrors("OnLoadGameViewStateDone", OnLoadGameViewStateDone))

-- Prints "[SENTIENTSYSTEMS] GAME_READY <turn>" when the player clicks the
-- loading screen's button, or the game clicks it for them. Commands work from
-- then on. The tuner's socket resets right after the click, and the line
-- reaches the bridge before the reset.
local function OnLoadScreenClose()
	SentientSystems_Print("GAME_READY", Game.GetCurrentGameTurn())
end

Events.LoadScreenClose.Add(SentientSystems_CatchErrors("OnLoadScreenClose", OnLoadScreenClose))

-- A test preset turns on auto-start so the loading screen clicks its own
-- button. The flag stays on through the load, so this turns it off, and the
-- player's next load waits for their click.
local function TurnOffAutoStart()
	Automation.SetAutoStartEnabled(false)
end

Events.LoadScreenClose.Add(SentientSystems_CatchErrors("TurnOffAutoStart", TurnOffAutoStart))

-- Prints "[SENTIENTSYSTEMS] GAME_EXIT <turn>" when the player exits to the main
-- menu. The socket stays open, and no Lua of a mod runs in the front end, so
-- this line is the bridge's only sign of the exit.
local function OnExitToMainMenu()
	SentientSystems_Print("GAME_EXIT", Game.GetCurrentGameTurn())
end

Events.ExitToMainMenu.Add(SentientSystems_CatchErrors("OnExitToMainMenu", OnExitToMainMenu))

-- The IDs of the living players on the team. A city-state has a team of its
-- own, so the list holds only the team's major players.
local function GetTeamPlayerIDs(team)
	local ids = {}

	for _, player in ipairs(PlayerManager.GetAlive()) do
		if player:GetTeam() == team then
			ids[#ids + 1] = player:GetID()
		end
	end

	return ids
end

-- Prints "[SENTIENTSYSTEMS] GAME_OVER <turn> <victory> <playerID>..." when a
-- team wins, with each player on the winning team. The game pauses on its end
-- screen, so no turn signal comes after it. The victory reads as OnTeamVictory
-- in EndGameMenu.lua reads it.
local function OnTeamVictory(team, victory)
	local row = GameInfo.Victories[victory]
	local victoryType = row and row.VictoryType or "VICTORY_DEFAULT"

	SentientSystems_Print("GAME_OVER", Game.GetCurrentGameTurn(), victoryType, unpack(GetTeamPlayerIDs(team)))
end

Events.TeamVictory.Add(SentientSystems_CatchErrors("OnTeamVictory", OnTeamVictory))

-- Prints "[SENTIENTSYSTEMS] AGENT_DEFEATED <playerID> <turn> <defeat>" when an
-- agent player is out of the game before any team wins. The defeat reads as
-- OnPlayerDefeat in EndGameMenu.lua reads it.
local function OnPlayerDefeat(playerID, defeat)
	if IsAgentID(playerID) then
		local row = GameInfo.Defeats[defeat]
		local defeatType = row and row.DefeatType or "DEFEAT_DEFAULT"

		SentientSystems_Print("AGENT_DEFEATED", playerID, Game.GetCurrentGameTurn(), defeatType)
	end
end

Events.PlayerDefeat.Add(SentientSystems_CatchErrors("OnPlayerDefeat", OnPlayerDefeat))

-- Prints "[SENTIENTSYSTEMS] CORE_LOADED <state>" each time the script loads,
-- including after a live reload, so the log shows where the core mod started.
SentientSystems_Print("CORE_LOADED", ContextPtr:GetID())
