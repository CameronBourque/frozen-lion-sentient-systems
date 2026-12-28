-- Lobby: docs/design/agents/slot-type/agent-option.md

include("PlayerSetupLogic")

local HUMAN_MARK = "SENTIENT_SYSTEMS_HUMAN"
local AGENT_MARK = "SENTIENT_SYSTEMS_AGENT"

local PLAYERS = {
	{ name = "Human", status = SlotStatus.SS_TAKEN, mark = HUMAN_MARK },
	{ name = "Agent", status = SlotStatus.SS_TAKEN, mark = AGENT_MARK },
	{ name = "AI", status = SlotStatus.SS_COMPUTER },
}
local YOUR_PLAYER = PLAYERS[1]
local DEFAULT_PLAYER = PLAYERS[3]

-- The game stays private, and the mod sets the turn style.
local HIDDEN_SETTINGS = { PrivateGame = true, TurnPhaseType = true }

local OFFLINE_TOOLTIP = "Go online in Steam, and sign in to your 2K account. If Civ VI started offline, restart it."

local rows = {}
local launching = false

-- The game's setup scripts call these by name, so a new one replaces it.
local CreateSetting = GameParameters_UI_CreateParameter
local ChangeMapSize = MapSize_ValueChanged

-- Seats count from 1, and player IDs from 0.
local function GetSeatConfig(seat)
	return PlayerConfigurations[seat - 1]
end

local function GetSeatPlayer(seat)
	local config = GetSeatConfig(seat)

	for _, player in ipairs(PLAYERS) do
		if player.mark and config:GetValue(player.mark) == true then
			return player
		end
	end

	return seat == 1 and YOUR_PLAYER or DEFAULT_PLAYER
end

local function SetSeatPlayer(seat, player)
	local config = GetSeatConfig(seat)

	config:SetSlotStatus(player.status)
	config:SetValue(HUMAN_MARK, player.mark == HUMAN_MARK)
	config:SetValue(AGENT_MARK, player.mark == AGENT_MARK)
end

local function ShowSeatPlayer(seat)
	rows[seat].Player:GetButton():SetText(GetSeatPlayer(seat).name)
end

local function AddChoices(row, seat)
	for _, player in ipairs(PLAYERS) do
		local choice = {}

		row.Player:BuildEntry("InstanceOne", choice)
		choice.Button:SetText(player.name)
		choice.Button:RegisterCallback(Mouse.eLClick, function()
			SetSeatPlayer(seat, player)
			ShowSeatPlayer(seat)
		end)
	end

	row.Player:CalculateInternals()
end

-- The first seat is yours, so its player can't change.
local function AddSeat(seat)
	local row = {}
	local yours = seat == 1

	ContextPtr:BuildInstanceForControl("Seat", row, Controls.SeatStack)
	row.Number:SetText("Seat " .. seat)
	row.You:SetHide(not yours)
	row.Player:SetHide(yours)
	AddChoices(row, seat)
	rows[seat] = row
end

local function GetSeatCount()
	return GameConfiguration.GetParticipatingPlayerCount() - GameConfiguration.GetHiddenPlayerCount()
end

-- A new map size can add seats, whose slots have no player yet.
local function UpdateSeats()
	local count = GetSeatCount()

	for seat = #rows + 1, count do
		AddSeat(seat)
	end

	for seat, row in ipairs(rows) do
		row.Top:SetHide(seat > count)
	end

	for seat = 1, count do
		SetSeatPlayer(seat, GetSeatPlayer(seat))
		ShowSeatPlayer(seat)
	end

	Controls.SeatStack:CalculateSize()
	Controls.SeatScrollPanel:CalculateInternalSize()
end

local function GetDefaultPlayerCount(size)
	local sizes = CachedQuery("SELECT DefaultPlayers FROM MapSizes WHERE Domain = ? AND MapSizeType = ? LIMIT 1", size.Domain, size.Value)

	return sizes and sizes[1] and sizes[1].DefaultPlayers
end

function GameParameters_UI_CreateParameter(setup, parameter)
	if not HIDDEN_SETTINGS[parameter.ParameterId] then
		CreateSetting(setup, parameter)
	end
end

-- The game stops at 8: docs/findings/lua/front-end/game-setup.md
function MapSize_ValueChanged(parameter)
	ChangeMapSize(parameter)

	local count = GetDefaultPlayerCount(parameter.Value)

	if count then
		GameConfiguration.SetParticipatingPlayerCount(count + GameConfiguration.GetHiddenPlayerCount())
	end

	RebuildPlayerParameters(true)
end

-- The menu resets the game mode: docs/findings/lua/front-end/joining-screen.md
local function SetUpGame()
	if not GameConfiguration.IsInternetMultiplayer() then
		GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
		GameConfiguration.SetValue("RULESET", nil)
		GameConfiguration.SetValue("PRIVATE_GAME", true)
	end

	RebuildPlayerParameters(true)
	GameSetup_RefreshParameters()
end

local function ReleaseSetup()
	ReleasePlayerParameters()
	HideGameSetup()
end

local function HostGame()
	-- A second click can come before the joining screen opens.
	if Network.IsInSession() then
		return
	end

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

local function GetStartProblem()
	-- The check that grays out the game's own Internet button.
	if not Network.IsInternetLobbyServiceAvailable() then
		return OFFLINE_TOOLTIP
	end

	return GetGameParametersError() and Locale.Lookup("LOC_SETUP_PARAMETER_ERROR") or nil
end

local function UpdateStartButton()
	local problem = GetStartProblem()

	Controls.StartButton:SetDisabled(problem ~= nil)
	Controls.StartButton:SetToolTipString(problem)
end

-- The game's setup scripts call it after each change to a setting.
function UI_PostRefreshParameters()
	UpdateSeats()
	UpdateStartButton()
end

local function ShowLobby()
	-- A setup rebuilt during a launch could change the game that starts.
	if not Network.IsInSession() then
		SetUpGame()
	end
end

local function CloseLobby()
	UIManager:DequeuePopup(ContextPtr)
end

local function HandleInput(input)
	if input:GetMessageType() == KeyEvents.KeyUp and input:GetKey() == Keys.VK_ESCAPE then
		CloseLobby()

		return true
	end

	return false
end

Controls.BackButton:RegisterCallback(Mouse.eLClick, CloseLobby)
Controls.StartButton:RegisterCallback(Mouse.eLClick, HostGame)
ContextPtr:SetInputHandler(HandleInput, true)
ContextPtr:SetShowHandler(ShowLobby)
ContextPtr:SetHideHandler(ReleaseSetup)
Events.FinishedGameplayContentConfigure.Add(LaunchHostedGame)
Events.SteamServersConnected.Add(UpdateStartButton)
Events.SteamServersDisconnected.Add(UpdateStartButton)
ContextPtr:SetShutdown(function()
	Events.FinishedGameplayContentConfigure.Remove(LaunchHostedGame)
	Events.SteamServersConnected.Remove(UpdateStartButton)
	Events.SteamServersDisconnected.Remove(UpdateStartButton)
end)
