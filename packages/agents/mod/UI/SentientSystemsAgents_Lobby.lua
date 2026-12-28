-- Lobby: docs/design/agents/slot-type/agent-option.md

include("PlayerSetupLogic")

-- The game's own default size, small, has six players.
local MAP_SIZE = "MAPSIZE_SMALL"
local SEAT_COUNT = 6

local HUMAN_MARK = "SENTIENT_SYSTEMS_HUMAN"
local AGENT_MARK = "SENTIENT_SYSTEMS_AGENT"

local PLAYERS = {
	{ name = "Human", status = SlotStatus.SS_TAKEN, mark = HUMAN_MARK },
	{ name = "Agent", status = SlotStatus.SS_TAKEN, mark = AGENT_MARK },
	{ name = "AI", status = SlotStatus.SS_COMPUTER },
}
local YOUR_PLAYER = PLAYERS[1]
local DEFAULT_PLAYER = PLAYERS[3]

local OFFLINE_TOOLTIP = "Go online in Steam, and sign in to your 2K account. If Civ VI started offline, restart it."

local rows = {}
local launching = false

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

	return DEFAULT_PLAYER
end

local function SetSeatPlayer(seat, player)
	local config = GetSeatConfig(seat)

	config:SetSlotStatus(player.status)
	config:SetValue(HUMAN_MARK, player.mark == HUMAN_MARK)
	config:SetValue(AGENT_MARK, player.mark == AGENT_MARK)
end

local function ShowSeatPlayers()
	for seat, row in ipairs(rows) do
		row.Player:GetButton():SetText(GetSeatPlayer(seat).name)
	end
end

local function AddChoices(row, seat)
	for _, player in ipairs(PLAYERS) do
		local choice = {}

		row.Player:BuildEntry("InstanceOne", choice)
		choice.Button:SetText(player.name)
		choice.Button:RegisterCallback(Mouse.eLClick, function()
			SetSeatPlayer(seat, player)
			ShowSeatPlayers()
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

-- As Play Now does: docs/findings/lua/front-end/game-setup.md
local function SetDefaults()
	GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
	GameConfiguration.SetValue("RULESET", nil)
	GameConfiguration.SetValue("PRIVATE_GAME", true)
	GameConfiguration.SetValue("TURN_TIMER_TYPE", DB.MakeHash("TURNTIMER_NONE"))
	MapConfiguration.SetValue("MAP_SIZE", DB.MakeHash(MAP_SIZE))
end

local function BuildSetup()
	BuildHeadlessGameSetup()
	RebuildPlayerParameters(true)
	GameSetup_RefreshParameters()
end

local function ReleaseSetup()
	ReleasePlayerParameters()
	HideGameSetup()
end

-- The menu resets the game mode: docs/findings/lua/front-end/joining-screen.md
local function SetUpGame()
	local isNew = not GameConfiguration.IsInternetMultiplayer()

	if isNew then
		SetDefaults()
	end

	BuildSetup()

	-- The refresh can reset the slots, so the seats come after it.
	if isNew then
		for seat = 1, SEAT_COUNT do
			SetSeatPlayer(seat, seat == 1 and YOUR_PLAYER or DEFAULT_PLAYER)
		end
	end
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

-- The check that grays out the game's own Internet button.
local function UpdateStartButton()
	local online = Network.IsInternetLobbyServiceAvailable()

	Controls.StartButton:SetDisabled(not online)
	Controls.StartButton:SetToolTipString(not online and OFFLINE_TOOLTIP or nil)
end

local function ShowLobby()
	-- A setup rebuilt during a launch could change the game that starts.
	if not Network.IsInSession() then
		SetUpGame()
		ShowSeatPlayers()
	end

	UpdateStartButton()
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

for seat = 1, SEAT_COUNT do
	AddSeat(seat)
end

Controls.SeatStack:CalculateSize()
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
