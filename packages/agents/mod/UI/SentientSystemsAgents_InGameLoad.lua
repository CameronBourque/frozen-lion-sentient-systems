-- Loads in a game: docs/design/agents/slot-type/game-modes.md#starts-and-loads

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_Connection")
include("SentientSystemsAgents_PendingLoad")

local PAUSE_MENU = "/InGame/TopOptionsMenu/"
local HUMAN_MARK = "SENTIENT_SYSTEMS_HUMAN"

local entry = {}

-- A hosted game can't load one itself: docs/findings/lua/in-game-load.md
local HandOverLoad = SentientSystems_CatchErrors("HandOverLoad", function(file)
	SentientSystems_SetPendingLoad(file)
	Events.ExitToMainMenu()
end)

local function HasSeveralPeople()
	local people = 0

	for _, playerID in ipairs(GameConfiguration.GetParticipatingPlayerIDs()) do
		if PlayerConfigurations[playerID]:GetValue(HUMAN_MARK) == true then
			people = people + 1
		end
	end

	return people > 1
end

-- As the pause menu's own Save Game opens its screen.
local function OpenLoadScreen()
	ContextPtr:LookUpControl(PAUSE_MENU .. "PauseWindow"):SetHide(true)
	UIManager:QueuePopup(ContextPtr:LookUpControl(PAUSE_MENU .. "LoadGameMenu"), PopupPriority.Current)
end

local function UpdateButton()
	local problem = SentientSystems_GetOfflineProblem()

	entry.Button:SetDisabled(problem ~= nil)
	entry.Button:SetToolTipString(problem or Locale.Lookup("LOC_GAME_MENU_LOAD_TOOLTIP"))
end

-- Expansions add buttons, so the place isn't a fixed number.
local function PlaceButton(stack)
	for index, child in ipairs(stack:GetChildren()) do
		if child:GetID() == "SaveGameButton" then
			-- Counts from 0, so this is the place after Save Game.
			stack:AddChildAtIndex(entry.Button, index)

			return
		end
	end
end

local function AddButton()
	local stack = ContextPtr:LookUpControl(PAUSE_MENU .. "MainStack")

	if not stack then
		print("SentientSystemsAgents found no pause menu to add Load Game to")

		return
	end

	ContextPtr:BuildInstanceForControl("LoadGameEntry", entry, stack)
	entry.Button:RegisterCallback(Mouse.eLClick, OpenLoadScreen)
	entry.Button:RegisterCallback(Mouse.eMouseEnter, function()
		UI.PlaySound("Main_Menu_Mouse_Over")
	end)
	PlaceButton(stack)
	UpdateButton()

	Events.SteamServersConnected.Add(UpdateButton)
	Events.SteamServersDisconnected.Add(UpdateButton)
end

-- This script loads too early to find the menu, which then sizes its list.
local ShowButton = SentientSystems_CatchErrors("ShowLoadButton", function()
	if entry.Button then
		UpdateButton()
	else
		AddButton()
	end
end)

LuaEvents.SentientSystemsAgents_LoadGame.Add(HandOverLoad)
ContextPtr:SetShutdown(function()
	Events.SteamServersConnected.Remove(UpdateButton)
	Events.SteamServersDisconnected.Remove(UpdateButton)
	LuaEvents.InGameTopOptionsMenu_Show.Remove(ShowButton)
	LuaEvents.SentientSystemsAgents_LoadGame.Remove(HandOverLoad)
end)

-- A game that isn't hosted shows the game's own button.
if GameConfiguration.IsNetworkMultiplayer() and not HasSeveralPeople() then
	LuaEvents.InGameTopOptionsMenu_Show.Add(ShowButton)
end
