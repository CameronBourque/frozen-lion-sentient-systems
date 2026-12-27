-- Main menu entry: docs/design/agents/slot-type.md#agent-option

local MENU_STACK = "/FrontEnd/MainMenu/MainMenuOptionStack"

-- Counts from 0, so the entry goes after Multiplayer.
local ENTRY_INDEX = 2

local stack = ContextPtr:LookUpControl(MENU_STACK)
local entry = {}

-- Each show moves it: docs/findings/lua/front-end/menu-entry.md
local function PlaceMenuEntry()
	stack:AddChildAtIndex(entry.Top, ENTRY_INDEX)
end

local function AddMenuEntry()
	ContextPtr:BuildInstanceForControl("MenuEntry", entry, stack)
	entry.Button:RegisterCallback(Mouse.eMouseEnter, function()
		UI.PlaySound("Main_Menu_Mouse_Over")
	end)
	PlaceMenuEntry()
	stack:CalculateSize()

	LuaEvents.UpdateFiraxisLiveState.Add(PlaceMenuEntry)
	ContextPtr:SetShutdown(function()
		LuaEvents.UpdateFiraxisLiveState.Remove(PlaceMenuEntry)
	end)
end

if stack then
	AddMenuEntry()
else
	print("SentientSystemsAgents found no main menu to add its entry to")
end
