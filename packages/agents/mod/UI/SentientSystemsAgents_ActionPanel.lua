-- Turn panel: docs/design/agents/turn-loop/turn-ends.md#your-turn

include("Civ6Common")

-- An expansion replaces the panel too: docs/findings/tuner/early-turn-end.md
if IsExpansion2Active() then
	include("ActionPanel_Expansion2")
elseif IsExpansion1Active() then
	include("ActionPanel_Expansion1")
else
	include("ActionPanel")
end

local GameUI = UI

local function RequestAction(action, ...)
	if action == ActionTypes.ACTION_ENDTURN then
		LuaEvents.SentientSystemsAgents_EndTurn()
	elseif action == ActionTypes.ACTION_UNREADYTURN then
		LuaEvents.SentientSystemsAgents_CancelEndTurn()
	end

	return GameUI.RequestAction(action, ...)
end

UI = setmetatable({ RequestAction = RequestAction }, { __index = GameUI })
