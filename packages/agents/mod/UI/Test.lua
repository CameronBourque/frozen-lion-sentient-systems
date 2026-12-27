-- Main menu entry and game start: docs/design/agents/slot-type/agent-option.md

include("PlayerSetupLogic")

local MENU_STACK = "/FrontEnd/MainMenu/MainMenuOptionStack"

-- Counts from 0, so the entry goes after Multiplayer.
local ENTRY_INDEX = 2

-- Half the seconds between two of the menu's own entries.
local ENTRY_DELAY = 0.09
local LABEL_DELAY = 0.2

-- Has as many players as the lobby has seats.
local MAP_SIZE = "MAPSIZE_SMALL"

local SEAT_SETUPS = {
	Human = { status = SlotStatus.SS_TAKEN, mark = "SENTIENT_SYSTEMS_HUMAN" },
	Agent = { status = SlotStatus.SS_TAKEN, mark = "SENTIENT_SYSTEMS_AGENT" },
	AI = { status = SlotStatus.SS_COMPUTER },
}

local stack = ContextPtr:LookUpControl(MENU_STACK)
local entry = {}
local lobby
local launching = false

-- As the game's own: docs/findings/lua/front-end/menu-entry.md#animation
local function MoveFlag(flag)
	local progress = flag:GetProgress()

	if flag:IsReversing() then
		if progress > 0.2 then
			flag:SetProgress(0.2)
			flag:Stop()
		elseif progress < 0.03 then
			flag:SetSpeed(0.4)
		end
	elseif progress < 0.1 then
		UI.PlaySound("Main_Menu_Expand_Notch")
	elseif progress > 0.65 then
		flag:SetSpeed(0.9)
	end
end

-- Another mod's menu may have no flag there.
local function GetMultiplayerPause()
	local multiplayer = stack:GetChildren()[ENTRY_INDEX]
	local flag = multiplayer and multiplayer:GetChildren()[1]

	return flag and flag.GetPauseTime and flag:GetPauseTime() or 0
end

local function PlayMenuEntry()
	local pause = GetMultiplayerPause() + ENTRY_DELAY

	entry.FlagAnim:SetPauseTime(pause)
	entry.FlagAnim:SetSpeed(4)
	entry.FlagAnim:SetToBeginning()
	entry.FlagAnim:Play()

	entry.LabelAlphaAnim:SetPauseTime(pause + LABEL_DELAY)
	entry.LabelAlphaAnim:SetToBeginning()
	entry.LabelAlphaAnim:Play()
end

-- A rebuilt menu moves it: docs/findings/lua/front-end/menu-entry.md
local function PlaceMenuEntry()
	if stack:GetChildren()[ENTRY_INDEX + 1] ~= entry.Top then
		stack:AddChildAtIndex(entry.Top, ENTRY_INDEX)
		PlayMenuEntry()
	end
end

local function OpenLobby()
	lobby = lobby or ContextPtr:LoadNewContext("SentientSystemsAgents_Lobby")
	UIManager:QueuePopup(lobby, PopupPriority.Current)
end

-- As Play Now does: docs/findings/lua/front-end/game-setup.md
local function SetUpHostedGame()
	GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
	GameConfiguration.SetValue("RULESET", nil)
	GameConfiguration.SetValue("PRIVATE_GAME", true)
	GameConfiguration.SetValue("TURN_TIMER_TYPE", DB.MakeHash("TURNTIMER_NONE"))
	MapConfiguration.SetValue("MAP_SIZE", DB.MakeHash(MAP_SIZE))
	BuildHeadlessGameSetup()
	RebuildPlayerParameters(true)
	GameSetup_RefreshParameters()
	ReleasePlayerParameters()
	HideGameSetup()
end

-- Seats count from 1, and player IDs from 0.
local function SetSeatPlayers(seats)
	for seat, player in ipairs(seats) do
		local config = PlayerConfigurations[seat - 1]
		local setup = SEAT_SETUPS[player]

		config:SetSlotStatus(setup.status)

		if setup.mark then
			config:SetValue(setup.mark, true)
		end
	end
end

local function HostGameForSeats(seats)
	-- A second click can come before the joining screen opens.
	if Network.IsInSession() then
		return
	end

	SetUpHostedGame()
	SetSeatPlayers(seats)
	Network.HostGame(ServerType.SERVER_TYPE_STEAM)
	launching = Network.IsInSession()
end

-- Other hosts and the load screen fire it too, so launch only our own.
local function LaunchHostedGame(event)
	if launching and event.Success and Network.IsInSession() then
		launching = false
		Network.LaunchGame()
	end
end

local function AddMenuEntry()
	ContextPtr:BuildInstanceForControl("MenuEntry", entry, stack)
	entry.FlagAnim:RegisterAnimCallback(MoveFlag)
	entry.Button:RegisterCallback(Mouse.eLClick, OpenLobby)
	entry.Button:RegisterCallback(Mouse.eMouseEnter, function()
		UI.PlaySound("Main_Menu_Mouse_Over")
	end)
	PlaceMenuEntry()
	stack:CalculateSize()

	LuaEvents.UpdateFiraxisLiveState.Add(PlaceMenuEntry)
	LuaEvents.SentientSystemsAgents_StartGame.Add(HostGameForSeats)
	Events.FinishedGameplayContentConfigure.Add(LaunchHostedGame)
	ContextPtr:SetShutdown(function()
		LuaEvents.UpdateFiraxisLiveState.Remove(PlaceMenuEntry)
		LuaEvents.SentientSystemsAgents_StartGame.Remove(HostGameForSeats)
		Events.FinishedGameplayContentConfigure.Remove(LaunchHostedGame)
	end)
end

if stack then
	AddMenuEntry()
else
	print("SentientSystemsAgents found no main menu to add its entry to")
end
