-- Main menu entry: docs/design/agents/slot-type/agent-option.md

include("SentientSystemsAgents_AutosaveSetting")
include("SentientSystemsAgents_GameStart")

local MENU_STACK = "/FrontEnd/MainMenu/MainMenuOptionStack"

-- Counts from 0, so the entry goes after Multiplayer.
local ENTRY_INDEX = 2

-- Half the seconds between two of the menu's own entries.
local ENTRY_DELAY = 0.09
local LABEL_DELAY = 0.2

local stack = ContextPtr:LookUpControl(MENU_STACK)
local entry = {}
local lobby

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
end

if stack then
	AddMenuEntry()
else
	print("SentientSystemsAgents found no main menu to add its entry to")
end

SentientSystems_ListenForStarts()
ContextPtr:SetShutdown(function()
	LuaEvents.UpdateFiraxisLiveState.Remove(PlaceMenuEntry)
	SentientSystems_StopListeningForStarts()
end)

-- A crash in one of the mod's games can leave it off.
SentientSystems_PutBackGameAutosave()
