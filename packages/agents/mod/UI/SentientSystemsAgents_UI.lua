-- UI script of the agent players mod: docs/design/agents/README.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsAgents_DllStatus")
SentientSystems_Include("SentientSystemsAgents_Notices")
SentientSystems_Include("SentientSystemsAgents_SeatNames")
SentientSystems_Include("SentientSystemsAgents_Seats")
SentientSystems_Include("SentientSystemsAgents_TurnEnds")

-- The id attribute in SentientSystemsAgents.modinfo.
local MOD_ID = "A650D0FD-3418-4B54-8FC1-9B1DD42ECC89"

-- No tag, since the bridge warns about a kind it doesn't know.
local function PrintAgentsVersion()
	for _, mod in ipairs(Modding.GetActiveMods()) do
		if mod.Id:upper() == MOD_ID then
			print("SentientSystemsAgents_UI loaded, version " .. Modding.GetModProperty(mod.Handle, "Version"))
		end
	end
end

-- No list when no seat is marked: docs/design/architecture/agent-players.md
local function GetAgentPlayers()
	local agents, people = SentientSystems_GetMarkedSeats()

	return #agents + #people > 0 and agents or nil
end

local function NameAgentSeats()
	local agents = SentientSystems_GetMarkedSeats()

	SentientSystems_NameAgents(agents)
end

local function MakeLocalSeatsHuman()
	if SentientSystems_IsLocalGame() then
		SentientSystems_MakeSeatsHuman()
	end
end

-- Before the first turn event: docs/design/agents/dll/hooks.md#when-they-act
local function AddLocalGameHooks()
	if SentientSystems_IsLocalGame() then
		print("Local game hooks on: " .. tostring(SentientSystems_AddLocalGameHooks()))
	end
end

-- Core made the table: docs/design/architecture/agent-players.md#player-list
local function ShareWithCore()
	ExposedMembers.SentientSystems.canDenounceAnyone = SentientSystems_CanDenounceAnyone
	ExposedMembers.SentientSystems.holdRequest = SentientSystems_HoldForAgent
	ExposedMembers.SentientSystems.isTurnDone = SentientSystems_IsTurnDone
	ExposedMembers.SentientSystems.noteAction = SentientSystems_NoteAction
	ExposedMembers.SentientSystems.noteDenouncement = SentientSystems_NoteDenouncement
	ExposedMembers.SentientSystems.agentPlayers = GetAgentPlayers()
end

SentientSystems_CatchErrors("PrintAgentsVersion", PrintAgentsVersion)()
SentientSystems_CatchErrors("ShareWithCore", ShareWithCore)()
SentientSystems_CatchErrors("NameAgentSeats", NameAgentSeats)()
SentientSystems_CatchErrors("MakeLocalSeatsHuman", MakeLocalSeatsHuman)()
SentientSystems_CatchErrors("AddLocalGameHooks", AddLocalGameHooks)()

-- Each batch of game events, since a turn can end or begin again in any.
Events.GameCoreEventPublishComplete.Add(SentientSystems_CatchErrors("EndAgentTurns", SentientSystems_EndAgentTurns))
Events.LocalPlayerChanged.Add(SentientSystems_CatchErrors("FinishSwitch", SentientSystems_FinishSwitch))
Events.PlayerTurnActivated.Add(SentientSystems_CatchErrors("EndTurnAgain", SentientSystems_EndTurnAgain))

-- From the turn panel: docs/design/agents/turn-loop/turn-ends.md#your-turn
LuaEvents.SentientSystemsAgents_EndTurn.Add(SentientSystems_CatchErrors("NoteYourEndTurn", SentientSystems_NoteYourEndTurn))
LuaEvents.SentientSystemsAgents_CancelEndTurn.Add(SentientSystems_CatchErrors("NoteYourCancel", SentientSystems_NoteYourCancel))
