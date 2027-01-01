-- Lobby: docs/design/agents/slot-type/agent-option.md

include("PlayerSetupLogic")
include("PopupDialog")
include("SentientSystemsAgents_Connection")
include("SentientSystemsAgents_SeatNames")

local HUMAN_MARK = "SENTIENT_SYSTEMS_HUMAN"
local AGENT_MARK = "SENTIENT_SYSTEMS_AGENT"

local PLAYERS = {
	{ name = "Human", status = SlotStatus.SS_TAKEN, mark = HUMAN_MARK },
	{ name = "Agent", status = SlotStatus.SS_TAKEN, mark = AGENT_MARK, nameHint = "Leader's name" },
	{ name = "AI", status = SlotStatus.SS_COMPUTER, nameHint = Locale.Lookup("LOC_SLOTLABEL_COMPUTER") },
}
local YOUR_PLAYER = PLAYERS[1]
local DEFAULT_PLAYER = PLAYERS[3]

-- The game gives your name only when it hosts.
local YOUR_NAME_HINT = "You"
local LOCKED_NAME_ALPHA = 0.7

local HOSTED_KIND = "Starts a hosted game."
local LOCAL_KIND = "Offline. If Civ VI can't host the game, it starts a local one."

-- The game stays private, and the mod sets the turn style.
local HIDDEN_SETTINGS = { GameName = true, KickVote = true, PrivateGame = true, TurnPhaseType = true }

-- The rows in Data/SentientSystemsAgents_Setup.sql.
local TURN_STYLE_SETTING = "SentientSystemsTurnStyle"
local ONE_AT_A_TIME = "TURNMODE_SEQUENTIAL"

-- Any other list, from another mod too, opens the last one.
local PICKERS = { CityStates = "CityStatePicker", LeaderPool1 = "LeaderPicker", LeaderPool2 = "LeaderPicker" }
local DEFAULT_PICKER = "MultiSelectWindow"
local PICKER_WINDOWS = { "CityStatePicker", "LeaderPicker", DEFAULT_PICKER }

-- The leader lists hold these too, but a pool can't.
local RANDOM_LEADERS = { RANDOM = true, RANDOM_POOL1 = true, RANDOM_POOL2 = true }

local LEADER_POOLS = {
	{ setting = "LeaderPool1", id = LeaderRandomPoolTypes.LEADER_RANDOM_POOL_1 },
	{ setting = "LeaderPool2", id = LeaderRandomPoolTypes.LEADER_RANDOM_POOL_2 },
}

local WINDOW_SHARE = 0.78
local MIN_SEATS_WIDTH = 770
local SETTINGS_COLUMN_WIDTH = 430
local SETTINGS_BORDER = 20
local PANEL_GAPS = 28
local SEAT_BORDER = 16

local rows = {}
local warning = PopupDialog:new("CityStateWarningPopup")
local leaderTooltip = {}

-- The game's setup scripts call these by name, so a new one replaces it.
local CreateSetting = GameParameters_UI_CreateParameter
local ChangeMapSize = MapSize_ValueChanged
local IsSettingRelevant = GetRelevantParameters

-- No one has joined yet: docs/findings/lua/front-end/setup-leaders.md
function CheckExternalEnabled(_, enabled)
	return enabled
end

function SetupParameters.Config_CanWriteParameter()
	return not Network.IsInSession()
end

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

	-- A name belongs to its player, so an agent never keeps a person's.
	if player ~= GetSeatPlayer(seat) then
		SentientSystems_SetSeatName(config, nil)
	end

	config:SetSlotStatus(player.status)
	config:SetValue(HUMAN_MARK, player.mark == HUMAN_MARK)
	config:SetValue(AGENT_MARK, player.mark == AGENT_MARK)
end

-- A text box has no hint of its own, so a label under it holds one.
local function ShowSeatName(seat, player)
	local row = rows[seat]
	local yours = seat == 1
	local locked = yours or player == DEFAULT_PLAYER
	local name = GetSeatConfig(seat):GetNickName()

	row.Name:SetText(name)
	row.Name:SetHide(locked)
	row.NameHint:SetText(yours and YOUR_NAME_HINT or player.nameHint or "")
	row.NameHint:SetHide(not locked and name ~= "")
	row.NameBox:SetAlpha(locked and LOCKED_NAME_ALPHA or 1)
end

local function ShowSeatPlayer(seat)
	local player = GetSeatPlayer(seat)

	rows[seat].Player:GetButton():SetText(player.name)
	ShowSeatName(seat, player)
end

local function AddChoices(row, seat)
	for _, player in ipairs(PLAYERS) do
		local choice = {}

		row.Player:BuildEntry("InstanceOne", choice)
		choice.Button:SetText(player.name)
		choice.Button:RegisterCallback(Mouse.eLClick, function()
			SetSeatPlayer(seat, player)
			GameSetup_RefreshParameters()
		end)
	end

	row.Player:CalculateInternals()
end

-- The first seat is yours, so its player can't change.
local function AddSeat(seat)
	local row = {}

	ContextPtr:BuildInstanceForControl("Seat", row, Controls.SeatStack)
	row.Number:SetText(seat)
	row.Player:SetDisabled(seat == 1)
	AddChoices(row, seat)
	row.Name:RegisterStringChangedCallback(function()
		row.NameHint:SetHide(row.Name:GetText() ~= "")
	end)
	row.Name:RegisterCommitCallback(function(name)
		SentientSystems_SetSeatName(GetSeatConfig(seat), name)
		GameSetup_RefreshParameters()
	end)
	rows[seat] = row
end

local function GetSeatCount()
	return GameConfiguration.GetParticipatingPlayerCount() - GameConfiguration.GetHiddenPlayerCount()
end

-- The people beside you, whose seats come after yours.
local function GetOtherPeople()
	local configs = {}

	for seat = 2, GetSeatCount() do
		if GetSeatPlayer(seat) == YOUR_PLAYER then
			configs[#configs + 1] = GetSeatConfig(seat)
		end
	end

	return configs
end

-- Only the lobby lets the turn style through, so other games keep theirs.
function GetRelevantParameters(setup, parameter)
	if parameter.ParameterId == TURN_STYLE_SETTING then
		return setup.PlayerId == nil
	end

	return IsSettingRelevant(setup, parameter)
end

-- The game's setup scripts call it when a screen defines it.
function GameParameters_FilterValues(setup, parameter, values)
	if parameter.ParameterId ~= TURN_STYLE_SETTING or #GetOtherPeople() == 0 then
		return setup:Default_Parameter_FilterValues(parameter, values)
	end

	for _, value in ipairs(values) do
		if value.Value == ONE_AT_A_TIME then
			return { value }
		end
	end
end

-- These dropdowns belong to the player parameters, so both are new.
local function RebuildSeats()
	RebuildPlayerParameters()

	for seat = 1, GetSeatCount() do
		if not rows[seat] then
			AddSeat(seat)
		end

		SetupLeaderPulldown(seat - 1, rows[seat], "PlayerPullDown", nil, nil, nil, nil, leaderTooltip)
		SetupHandicapPulldown(seat - 1, rows[seat].Difficulty)
	end
end

local function ResizeSeats()
	local width = Controls.SeatScrollPanel:GetSizeX() - SEAT_BORDER

	for _, row in ipairs(rows) do
		row.Top:SetSizeX(width)
	end
end

-- The game's setup scripts size the stacks in the columns, but not these.
local function ResizeSettings()
	Controls.SettingsColumn1:CalculateSize()
	Controls.SettingsColumn2:CalculateSize()
	Controls.ParametersStack:CalculateSize()
	Controls.ParametersScrollPanel:CalculateInternalSize()
end

-- The layout file can't hold a share of the screen, only fixed sizes.
local function ResizeLobby()
	local screenWidth = UIManager:GetScreenSizeVal()
	local settingsWidth = SETTINGS_COLUMN_WIDTH + SETTINGS_BORDER
	local minWidth = MIN_SEATS_WIDTH + PANEL_GAPS + settingsWidth
	local width = math.min(screenWidth, math.max(minWidth, math.floor(screenWidth * WINDOW_SHARE)))

	if width >= minWidth + SETTINGS_COLUMN_WIDTH then
		settingsWidth = settingsWidth + SETTINGS_COLUMN_WIDTH
	end

	Controls.Window:SetSizeX(width)
	Controls.SettingsPanel:SetSizeX(settingsWidth)
	Controls.SeatPanel:SetSizeX(width - PANEL_GAPS - settingsWidth)
	Controls.ParametersStack:SetWrapWidth(settingsWidth - SETTINGS_BORDER / 2)
	ResizeSettings()
	ResizeSeats()
end

local function HandleSystemUpdate(update)
	if update == SystemUpdateUI.ScreenResize then
		ResizeLobby()
	end
end

-- A new map size can add seats, whose slots have no player yet.
local function UpdateSeats()
	local count = GetSeatCount()

	for seat, row in ipairs(rows) do
		row.Top:SetHide(seat > count)
	end

	for seat = 1, count do
		SetSeatPlayer(seat, GetSeatPlayer(seat))
	end

	SentientSystems_NumberDefaultNames(GetOtherPeople())

	for seat = 1, count do
		ShowSeatPlayer(seat)
	end

	ResizeSeats()
	Controls.SeatStack:CalculateSize()
	Controls.SeatScrollPanel:CalculateInternalSize()
end

local function GetDefaultPlayerCount(size)
	local sizes = CachedQuery("SELECT DefaultPlayers FROM MapSizes WHERE Domain = ? AND MapSizeType = ? LIMIT 1", size.Domain, size.Value)

	return sizes and sizes[1] and sizes[1].DefaultPlayers
end

-- The game closes only AI slots: docs/findings/lua/front-end/game-setup.md
local function ReleaseSeatsAfter(count)
	for seat = count + 1, GetSeatCount() do
		SetSeatPlayer(seat, DEFAULT_PLAYER)
	end
end

local function CountChoices(choices)
	local count = 0

	for _, choice in ipairs(choices) do
		if not RANDOM_LEADERS[choice.Value] then
			count = count + 1
		end
	end

	return count
end

local function ShowPicked(button, parameter)
	local total = CountChoices(parameter.Values)
	local picked = parameter.Value and #parameter.Value or 0

	-- These settings hold what you leave out.
	if parameter.UxHint == "InvertSelection" then
		picked = total - picked
	end

	if picked == total then
		button:LocalizeAndSetText("LOC_SELECTION_EVERYTHING")
	elseif picked == 0 then
		button:LocalizeAndSetText("LOC_SELECTION_NOTHING")
	else
		button:LocalizeAndSetText("LOC_SELECTION_CUSTOM", picked)
	end
end

local function OpenPicker(setup, id)
	local window = PICKERS[id] or DEFAULT_PICKER

	LuaEvents[window .. "_Initialize"](setup.Parameters[id], setup)
	Controls[window]:SetHide(false)
end

-- As HostGame.lua does: docs/findings/lua/front-end/setup-pickers.md
local function CreatePicker(setup, parameter)
	local stack = GetControlStack(parameter.GroupId)

	if not stack then
		return nil
	end

	local row = g_ButtonParameterManager:GetInstance()

	g_SortingMap[tostring(row.ButtonRoot)] = parameter
	row.ButtonRoot:ChangeParent(stack)
	row.StringName:SetText(parameter.Name)
	row.Button:SetToolTipString(parameter.Description)
	row.Button:RegisterCallback(Mouse.eLClick, function()
		OpenPicker(setup, parameter.ParameterId)
	end)

	return {
		Control = row,
		UpdateValue = function(_, current)
			ShowPicked(row.Button, current)
		end,
		SetEnabled = function(enabled, current)
			row.Button:SetDisabled(not enabled or #current.Values <= 1)
		end,
		SetVisible = function(visible)
			row.ButtonRoot:SetHide(not visible)
		end,
		Destroy = function()
			g_ButtonParameterManager:ReleaseInstance(row)
		end,
	}
end

function GameParameters_UI_CreateParameter(setup, parameter)
	local id = parameter.ParameterId

	if HIDDEN_SETTINGS[id] then
		return
	end

	if parameter.Array and not g_ParameterFactories[id] then
		setup.Controls[id] = CreatePicker(setup, parameter)
	else
		CreateSetting(setup, parameter)
	end
end

local function GetSetting(id)
	return g_GameParameters and g_GameParameters.Parameters and g_GameParameters.Parameters[id]
end

local function SetSetting(id, value)
	local parameter = GetSetting(id)

	if parameter then
		g_GameParameters:SetParameterValue(parameter, value)
		Network.BroadcastGameConfig()
	end
end

-- The game's own screens send these events too, while the lobby is closed.
local function SetPicked(id, picked)
	local parameter = GetSetting(id)

	if not parameter then
		return
	end

	local isPicked = {}
	local values = {}

	for _, value in ipairs(picked) do
		isPicked[value] = true
	end

	for _, choice in ipairs(parameter.Values) do
		if isPicked[choice.Value] then
			values[#values + 1] = choice
		end
	end

	SetSetting(id, values)
end

-- The game stops at 8: docs/findings/lua/front-end/game-setup.md
function MapSize_ValueChanged(parameter)
	local count = GetDefaultPlayerCount(parameter.Value)

	if count then
		ReleaseSeatsAfter(count)
	end

	ChangeMapSize(parameter)

	if count then
		GameConfiguration.SetParticipatingPlayerCount(count + GameConfiguration.GetHiddenPlayerCount())
	end

	RebuildSeats()
end

-- The menu resets the game mode: docs/findings/lua/front-end/joining-screen.md
local function SetUpGame()
	if not GameConfiguration.IsInternetMultiplayer() then
		GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)
		GameConfiguration.SetValue("RULESET", nil)
		GameConfiguration.SetValue("PRIVATE_GAME", true)
	end

	RebuildSeats()
	GameSetup_RefreshParameters()
end

local function ReleaseSetup()
	ReleasePlayerParameters()
	HideGameSetup()
end

local function HasTooFewCityStates()
	local cityStates = GetSetting("CityStates")
	local count = GetSetting("CityStateCount")

	if not cityStates or not count then
		return false
	end

	local excluded = cityStates.Value and #cityStates.Value or 0

	return #cityStates.AllValues - excluded < count.Value
end

local function CountPoolSeats(pool)
	local count = 0

	for seat = 1, GetSeatCount() do
		if GetSeatConfig(seat):GetLeaderRandomPoolID() == pool.id then
			count = count + 1
		end
	end

	return count
end

local function HasTooFewLeaders()
	for _, pool in ipairs(LEADER_POOLS) do
		local setting = GetSetting(pool.setting)

		if setting then
			local excluded = setting.Value and #setting.Value or 0

			if CountPoolSeats(pool) > CountChoices(setting.AllValues) - excluded then
				return true
			end
		end
	end

	return false
end

local function HostGame()
	LuaEvents.SentientSystemsAgents_HostGame()
end

local function CheckLeaderPools()
	if HasTooFewLeaders() then
		warning:ShowOkCancelDialog(Locale.Lookup("LOC_LEADER_POOL_TOO_FEW_WARNING"), HostGame)
	else
		HostGame()
	end
end

local function StartGame()
	-- A second click can come before the joining screen opens.
	if Network.IsInSession() then
		return
	end

	if HasTooFewCityStates() then
		warning:ShowOkCancelDialog(Locale.Lookup("LOC_CITY_STATE_PICKER_TOO_FEW_WARNING"), CheckLeaderPools)
	else
		CheckLeaderPools()
	end
end

local function OpenLoadScreen()
	if not Network.IsInSession() then
		UIManager:QueuePopup(Controls.SentientSystemsAgents_LoadGameMenu, PopupPriority.Current)
	end
end

local function GetSetupProblem()
	if GetGameParametersError() then
		return Locale.Lookup("LOC_SETUP_PARAMETER_ERROR")
	end

	for seat = 1, GetSeatCount() do
		if GetPlayerParameterError(seat - 1) then
			return Locale.Lookup("LOC_SETUP_PLAYER_PARAMETER_ERROR")
		end
	end

	return nil
end

local function UpdateStartButton()
	local problem = GetSetupProblem()

	Controls.StartButton:SetDisabled(problem ~= nil)
	Controls.StartButton:SetToolTipString(problem)
end

-- The game can still host after a drop: docs/findings/tuner/multiplayer.md
local function ShowGameKind()
	local offline = SentientSystems_GetOfflineProblem()

	Controls.GameKind:SetText(offline and LOCAL_KIND or HOSTED_KIND)
	Controls.GameKind:SetToolTipString(offline)
end

-- The game's setup scripts call it after each change to a setting.
function UI_PostRefreshParameters()
	UpdateSeats()
	ResizeSettings()
	UpdateStartButton()
	ShowGameKind()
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

-- A text box takes the Esc that leaves it, so only its key up gets here.
local escapeDown = false

local function HandleInput(input)
	if input:GetKey() ~= Keys.VK_ESCAPE then
		return false
	end

	local message = input:GetMessageType()

	if message == KeyEvents.KeyDown then
		escapeDown = true
	elseif message == KeyEvents.KeyUp then
		if escapeDown and warning:IsOpen() then
			warning:Close()
		elseif escapeDown then
			CloseLobby()
		end

		escapeDown = false

		return true
	end

	return false
end

local function AddLeaderTooltip()
	ContextPtr:BuildInstanceForControl("CivToolTip", leaderTooltip, Controls.TooltipContainer)
	leaderTooltip.UniqueIconIM = InstanceManager:new("IconInfoInstance", "Top", leaderTooltip.InfoStack)
	leaderTooltip.HeaderIconIM = InstanceManager:new("IconInstance", "Top", leaderTooltip.InfoStack)
	leaderTooltip.CivHeaderIconIM = InstanceManager:new("CivIconInstance", "Top", leaderTooltip.InfoStack)
	leaderTooltip.HeaderIM = InstanceManager:new("HeaderInstance", "Top", leaderTooltip.InfoStack)
end

AddLeaderTooltip()
ResizeLobby()
Controls.BackButton:RegisterCallback(Mouse.eLClick, CloseLobby)
Controls.LoadButton:RegisterCallback(Mouse.eLClick, OpenLoadScreen)
Controls.StartButton:RegisterCallback(Mouse.eLClick, StartGame)
ContextPtr:SetInputHandler(HandleInput, true)
ContextPtr:SetShowHandler(ShowLobby)
ContextPtr:SetHideHandler(ReleaseSetup)
Events.SystemUpdateUI.Add(HandleSystemUpdate)
Events.SteamServersConnected.Add(ShowGameKind)
Events.SteamServersDisconnected.Add(ShowGameKind)

for _, window in ipairs(PICKER_WINDOWS) do
	LuaEvents[window .. "_SetParameterValues"].Add(SetPicked)
end

-- Sent when you leave the picker, to undo a change to the count.
LuaEvents.CityStatePicker_SetParameterValue.Add(SetSetting)
ContextPtr:SetShutdown(function()
	Events.SystemUpdateUI.Remove(HandleSystemUpdate)
	Events.SteamServersConnected.Remove(ShowGameKind)
	Events.SteamServersDisconnected.Remove(ShowGameKind)
	LuaEvents.CityStatePicker_SetParameterValue.Remove(SetSetting)

	for _, window in ipairs(PICKER_WINDOWS) do
		LuaEvents[window .. "_SetParameterValues"].Remove(SetPicked)
	end
end)
