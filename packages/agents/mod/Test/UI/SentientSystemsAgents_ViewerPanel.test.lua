local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"
local YOU, FRIEND, AGENT = 0, 1, 2

-- By UI context, the game's script with no expansion, then with each.
local PANELS = {
	ActionPanel = { "ActionPanel", "ActionPanel_Expansion1", "ActionPanel_Expansion2" },
	DiplomacyActionView = { "DiplomacyActionView", "DiplomacyActionView_Expansion1", "DiplomacyActionView_Expansion2" },
	DiplomacyRibbon = { "DiplomacyRibbon", "DiplomacyRibbon_Expansion1", "DiplomacyRibbon_Expansion2" },
	TopPanel = { "TopPanel", "TopPanel_Expansion1", "TopPanel_Expansion2" },
	WorldTracker = { "WorldTracker", "WorldTracker_Expansion1", "WorldTracker_Expansion1" },
}

local env
local seatID
local expansion
local included
local readAtLoad

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	env = Game.new()
	seatID, expansion, included, readAtLoad = YOU, 2, {}, nil
	env.ExposedMembers = { SentientSystemsAgents = {} }
	env.Game = {
		GetLocalPlayer = function()
			return seatID
		end,
		GetLocalObserver = function()
			return seatID
		end,
	}

	local include = env.include

	function env.include(name)
		if name:find("^SentientSystems") then
			include(name)
		elseif name ~= "Civ6Common" then
			included[#included + 1] = name
			readAtLoad = env.Game.GetLocalPlayer()
		end
	end

	function env.IsExpansion1Active()
		return expansion == 1
	end

	function env.IsExpansion2Active()
		return expansion == 2
	end
end)

local function LoadPanel(context)
	Game.run(env, "UI/SentientSystemsAgents_" .. context .. ".lua")
end

describe("each panel that stays yours", function()
	for context, scripts in pairs(PANELS) do
		it("starts from the game's script in play: " .. context, function()
			for number, script in ipairs(scripts) do
				expansion = number - 1
				included = {}
				-- A new UI state has the game's own functions.
				env.Game = { GetLocalPlayer = env.Game.GetLocalPlayer }
				LoadPanel(context)

				assert.same({ script }, included)
			end
		end)

		it("is replaced only in games from the lobby, after the expansions: " .. context, function()
			local file = assert(io.open(MODINFO))
			local id = 'id="SentientSystemsAgents_' .. context .. '"'
			local action = file:read("*a"):match("<ReplaceUIScript (" .. id .. ".-)</ReplaceUIScript>")

			file:close()

			assert.is_truthy(action:find('criteria="SentientSystemsAgents_FromLobby"', 1, true))
			assert.is_truthy(action:find("<LoadOrder>1000</LoadOrder>", 1, true))
			assert.is_truthy(action:find("<LuaContext>" .. context .. "</LuaContext>", 1, true))
			assert.is_truthy(action:find("<LuaReplace>UI/SentientSystemsAgents_" .. context .. ".lua</LuaReplace>", 1, true))
		end)
	end

	it("leaves the notification panel to the game, since it can freeze", function()
		local file = assert(io.open(MODINFO))
		local text = file:read("*a")

		file:close()

		assert.is_nil(text:find("NotificationPanel", 1, true))
	end)
end)

describe("a viewer's panel", function()
	it("reads the player in the seat until a switch names a viewer", function()
		seatID = FRIEND
		LoadPanel("TopPanel")

		assert.equal(FRIEND, readAtLoad)
		assert.equal(FRIEND, env.Game.GetLocalPlayer())
		assert.equal(FRIEND, env.Game.GetLocalObserver())
	end)

	it("reads you while an agent has the seat, and the next person after you", function()
		LoadPanel("TopPanel")
		env.ExposedMembers.SentientSystemsAgents.viewerID = YOU
		seatID = AGENT

		assert.equal(YOU, env.Game.GetLocalPlayer())
		assert.equal(YOU, env.Game.GetLocalObserver())

		env.ExposedMembers.SentientSystemsAgents.viewerID = FRIEND
		seatID = FRIEND

		assert.equal(FRIEND, env.Game.GetLocalPlayer())
	end)

	it("loads when the gameplay script shared nothing", function()
		env.ExposedMembers = {}
		LoadPanel("TopPanel")

		assert.equal(YOU, env.Game.GetLocalPlayer())
	end)
end)
