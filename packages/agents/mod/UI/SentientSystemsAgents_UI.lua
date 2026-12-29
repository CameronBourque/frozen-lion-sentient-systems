-- UI script of the agent players mod: docs/design/agents/README.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsAgents_HeldRequests")

-- The id attribute in SentientSystemsAgents.modinfo.
local MOD_ID = "A650D0FD-3418-4B54-8FC1-9B1DD42ECC89"

-- The lobby's marks: docs/design/agents/slot-type/agent-option.md
local AGENT_MARK = "SENTIENT_SYSTEMS_AGENT"
local HUMAN_MARK = "SENTIENT_SYSTEMS_HUMAN"

-- No tag, since the bridge warns about a kind it doesn't know.
local function PrintAgentsVersion()
	for _, mod in ipairs(Modding.GetActiveMods()) do
		if mod.Id:upper() == MOD_ID then
			print("SentientSystemsAgents_UI loaded, version " .. Modding.GetModProperty(mod.Handle, "Version"))
		end
	end
end

local function IsMarked(playerID, mark)
	return PlayerConfigurations[playerID]:GetValue(mark) == true
end

-- No list when the lobby marked no seat: docs/design/architecture.md
local function GetMarkedAgents()
	local agents = {}
	local isFromLobby = false

	-- Defeated players count too, so a load keeps them on the list.
	for _, playerID in ipairs(GameConfiguration.GetParticipatingPlayerIDs()) do
		if IsMarked(playerID, AGENT_MARK) then
			agents[#agents + 1] = playerID
			isFromLobby = true
		elseif IsMarked(playerID, HUMAN_MARK) then
			isFromLobby = true
		end
	end

	return isFromLobby and agents or nil
end

-- Core made the table: docs/design/architecture.md#player-list
local function ShareWithCore()
	ExposedMembers.SentientSystems.holdRequest = SentientSystems_KeepHeldRequest
	ExposedMembers.SentientSystems.agentPlayers = GetMarkedAgents()
end

SentientSystems_CatchErrors("PrintAgentsVersion", PrintAgentsVersion)()
SentientSystems_CatchErrors("ShareWithCore", ShareWithCore)()
