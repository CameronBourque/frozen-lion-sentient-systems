-- Local game check: docs/design/agents/dll/hooks.md#when-the-hooks-arent-on

include("SentientSystemsAgents_Seats")

-- The version whose code the DLL's hashes match. Change both together.
local KNOWN_VERSION = "1.0.12.74 (1331792)"

-- The game loads our DLL with no other rules.
local DLL_GAME_CORE = "Expansion2"

local INTRO = "Civ VI can't host the game now, and agents and other people can't play in a local one. "
local HOW_TO_HOST = ", or go online in Steam and sign in to your 2K account, so that Civ VI can host the game."

local function GetGameCore()
	local rows = DB.ConfigurationQuery("SELECT GameCore FROM Rulesets WHERE RulesetType = ? LIMIT 1", GameConfiguration.GetValue("RULESET"))

	return rows and rows[1] and rows[1].GameCore
end

-- What keeps the setup's players out of a local game, or nil.
function SentientSystems_GetLocalGameProblem()
	local agents, people = SentientSystems_GetMarkedSeats()

	-- With only you and the native AI, it needs no DLL.
	if #agents + #people < 2 then
		return nil
	end

	local version = UI.GetAppVersion()

	if version ~= KNOWN_VERSION then
		return INTRO .. "Sentient Systems doesn't know Civ VI " .. version .. " yet. Update the mod" .. HOW_TO_HOST
	end

	if GetGameCore() ~= DLL_GAME_CORE then
		return INTRO .. "That needs the Gathering Storm rules. Pick them as the Ruleset" .. HOW_TO_HOST
	end

	return nil
end
