-- Turn panel: docs/design/agents/turn-loop/turn-ends.md#your-turn

include("SentientSystemsAgents_ViewerPanel")
SentientSystems_LoadViewerPanel("ActionPanel", "ActionPanel_Expansion1", "ActionPanel_Expansion2")

local GameUI = UI

local function RequestAction(action, ...)
	local isEndTurn, isCancel = action == ActionTypes.ACTION_ENDTURN, action == ActionTypes.ACTION_UNREADYTURN

	-- It would end the turn of the agent in the seat.
	if (isEndTurn or isCancel) and not SentientSystems_IsViewerSeated() then
		return
	end

	if isEndTurn then
		LuaEvents.SentientSystemsAgents_EndTurn()
	elseif isCancel then
		LuaEvents.SentientSystemsAgents_CancelEndTurn()
	end

	return GameUI.RequestAction(action, ...)
end

UI = setmetatable({ RequestAction = RequestAction }, { __index = GameUI })
