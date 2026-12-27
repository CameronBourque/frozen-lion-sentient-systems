-- Lobby: docs/design/agents/slot-type.md#agent-option

-- The game's own default size, small, has six players.
local SEAT_COUNT = 6

local PLAYERS = { "Human", "AI" }
local DEFAULT_PLAYER = "AI"

local function SetPlayer(row, player)
	row.Player:GetButton():SetText(player)
end

local function AddChoices(row)
	for _, player in ipairs(PLAYERS) do
		local choice = {}

		row.Player:BuildEntry("InstanceOne", choice)
		choice.Button:SetText(player)
		choice.Button:RegisterCallback(Mouse.eLClick, function()
			SetPlayer(row, player)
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

	if not yours then
		AddChoices(row)
		SetPlayer(row, DEFAULT_PLAYER)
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

for seat = 1, SEAT_COUNT do
	AddSeat(seat)
end

Controls.SeatStack:CalculateSize()
Controls.BackButton:RegisterCallback(Mouse.eLClick, CloseLobby)
ContextPtr:SetInputHandler(HandleInput, true)
