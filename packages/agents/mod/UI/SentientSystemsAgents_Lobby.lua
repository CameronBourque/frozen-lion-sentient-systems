-- Lobby: docs/design/agents/slot-type/agent-option.md

-- The game's own default size, small, has six players.
local SEAT_COUNT = 6

local PLAYERS = { "Human", "Agent", "AI" }
local YOUR_PLAYER = "Human"
local DEFAULT_PLAYER = "AI"

local OFFLINE_TOOLTIP = "Go online in Steam, and sign in to your 2K account. If Civ VI started offline, restart it."

local seats = {}

local function SetPlayer(row, seat, player)
	seats[seat] = player
	row.Player:GetButton():SetText(player)
end

local function AddChoices(row, seat)
	for _, player in ipairs(PLAYERS) do
		local choice = {}

		row.Player:BuildEntry("InstanceOne", choice)
		choice.Button:SetText(player)
		choice.Button:RegisterCallback(Mouse.eLClick, function()
			SetPlayer(row, seat, player)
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

	if yours then
		seats[seat] = YOUR_PLAYER
	else
		AddChoices(row, seat)
		SetPlayer(row, seat, DEFAULT_PLAYER)
	end
end

local function StartGame()
	LuaEvents.SentientSystemsAgents_StartGame(seats)
end

-- The check that grays out the game's own Internet button.
local function UpdateStartButton()
	local online = Network.IsInternetLobbyServiceAvailable()

	Controls.StartButton:SetDisabled(not online)
	Controls.StartButton:SetToolTipString(not online and OFFLINE_TOOLTIP or nil)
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
Controls.StartButton:RegisterCallback(Mouse.eLClick, StartGame)
ContextPtr:SetInputHandler(HandleInput, true)
ContextPtr:SetShowHandler(UpdateStartButton)
Events.SteamServersConnected.Add(UpdateStartButton)
Events.SteamServersDisconnected.Add(UpdateStartButton)
ContextPtr:SetShutdown(function()
	Events.SteamServersConnected.Remove(UpdateStartButton)
	Events.SteamServersDisconnected.Remove(UpdateStartButton)
end)
