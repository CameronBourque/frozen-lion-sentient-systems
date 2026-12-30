-- Unit flags: docs/design/agents/cover-and-spectator.md#unit-flags

-- The mode replaces the script too, and includes the game's own.
if GameConfiguration.GetValue("GAMEMODE_BARBARIAN_CLANS") then
	include("UnitFlagManager_BarbarianClansMode")
else
	include("UnitFlagManager")
end

include("SentientSystemsCore_Visibility")
include("SentientSystemsAgents_Viewer")

local GameSetFogState = UnitFlag.SetFogState
local GameOnLocalPlayerChanged = OnLocalPlayerChanged
local GameSubscribe = Subscribe
local GameUnsubscribe = Unsubscribe

-- Whose flags are up.
local shownViewerID = Game.GetLocalPlayer()

local function CanViewerSee(unit)
	local viewerID = SentientSystems_GetViewer()

	return unit:GetOwner() == viewerID or SentientSystems_IsUnitVisible(viewerID, unit)
end

-- The game asks for what the local player sees, an agent in a switch.
function UnitFlag.SetFogState(self, state)
	local unit = self:GetUnit()

	if state == RevealedState.VISIBLE and unit and not CanViewerSee(unit) then
		state = RevealedState.HIDDEN
	end

	GameSetFogState(self, state)
end

-- The game hides every flag here, so yours would blink at each switch.
function OnLocalPlayerChanged(...)
	local viewerID = SentientSystems_GetViewer()

	if viewerID ~= shownViewerID then
		shownViewerID = viewerID
		GameOnLocalPlayerChanged(...)
	end
end

-- The game asks too early, or not at all: docs/findings/tuner/local-screen.md
local function SettleMovedUnit(playerID, unitID)
	local flag = GetUnitFlag(playerID, unitID)
	local unit = flag and flag:GetUnit()

	if unit then
		flag:SetFogState(CanViewerSee(unit) and RevealedState.VISIBLE or RevealedState.HIDDEN)
	end
end

function Subscribe()
	GameSubscribe()
	Events.UnitMoved.Add(SettleMovedUnit)
	Events.UnitMoveComplete.Add(SettleMovedUnit)
end

function Unsubscribe()
	GameUnsubscribe()
	Events.UnitMoved.Remove(SettleMovedUnit)
	Events.UnitMoveComplete.Remove(SettleMovedUnit)
end
