-- UI script of the agent players mod: docs/design/agents/README.md

include("SentientSystemsCore_Common")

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

SentientSystems_CatchErrors("PrintAgentsVersion", PrintAgentsVersion)()
