local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"
local HIDDEN, VISIBLE = 0, 2
local YOU, AGENT, RIVAL = 0, 1, 2

local env
local viewerID
local included
local seen
local clans
local isFound
local resets

setup(function()
	Game.addMod(MODINFO)
end)

local function MakeEvent()
	local handlers = {}

	return {
		Add = function(handler)
			handlers[handler] = true
		end,
		Remove = function(handler)
			handlers[handler] = nil
		end,
		Fire = function(...)
			for handler in pairs(handlers) do
				handler(...)
			end
		end,
	}
end

-- A flag of a unit that stands on the tile with its own ID.
local function AddFlag(playerID, unitID, options)
	options = options or {}

	local unit = {
		GetOwner = function()
			return playerID
		end,
		GetID = function()
			return unitID
		end,
		GetX = function()
			return unitID
		end,
		GetY = function()
			return 0
		end,
		GetUnitType = function()
			return options.isSpy and 2 or 1
		end,
		HasHiddenVisibility = function()
			return options.isStealthy or false
		end,
	}
	local flag = setmetatable({
		GetUnit = function()
			return not options.isGone and unit or nil
		end,
	}, env.UnitFlag)

	env.flags[playerID .. "/" .. unitID] = flag

	return flag
end

local function ListOfOne()
	return {
		Members = function()
			return ipairs({ { GetComponentID = function() end } })
		end,
	}
end

-- The parts of the game's script that this one reads.
local function LoadGameScript()
	env.UnitFlag = {
		SetFogState = function(self, state)
			self.m_eVisibility = state
		end,
	}
	env.UnitFlag.__index = env.UnitFlag

	function env.GetUnitFlag(playerID, unitID)
		return env.flags[playerID .. "/" .. unitID]
	end

	function env.OnLocalPlayerChanged()
		resets = resets + 1
	end

	function env.Subscribe()
		env.subscribed = true
	end

	function env.Unsubscribe()
		env.subscribed = false
	end
end

local function LoadFlags()
	Game.run(env, "UI/SentientSystemsAgents_UnitFlagManager.lua")
	env.Subscribe()
end

before_each(function()
	env = Game.new()
	viewerID = YOU
	included = {}
	seen = {}
	clans = false
	isFound = false
	resets = 0
	env.flags = {}
	env.RevealedState = { HIDDEN = HIDDEN, VISIBLE = VISIBLE }
	env.Events = { UnitMoved = MakeEvent(), UnitMoveComplete = MakeEvent() }
	env.GameInfo = { Units = { {}, { Spy = true } } }
	env.Game = {
		GetLocalPlayer = function()
			return AGENT
		end,
	}
	env.GameConfiguration = {
		GetValue = function(name)
			return name == "GAMEMODE_BARBARIAN_CLANS" and clans
		end,
	}
	env.Players = { [YOU] = { GetCities = ListOfOne, GetUnits = ListOfOne } }
	env.CombatManager = {
		GetBestDefender = function(_, x)
			if isFound then
				return AGENT, x
			end
		end,
	}
	env.ExposedMembers = {
		SentientSystemsAgents = { viewerID = viewerID },
		SentientSystems = {
			isVisible = function(playerID, x)
				return seen[playerID] ~= nil and seen[playerID][x] == true
			end,
		},
	}

	local include = env.include

	function env.include(name)
		included[#included + 1] = name

		if name:find("^UnitFlagManager") then
			LoadGameScript()
		else
			include(name)
		end
	end
end)

describe("the unit flags", function()
	it("start from the script that the game mode needs", function()
		LoadFlags()
		assert.equal("UnitFlagManager", included[1])

		clans = true
		included = {}
		LoadFlags()
		assert.equal("UnitFlagManager_BarbarianClansMode", included[1])
	end)

	it("show on a tile that the viewer sees, and not on another", function()
		LoadFlags()
		seen[YOU] = { [5] = true }
		seen[AGENT] = { [5] = true, [6] = true }

		for _, owner in ipairs({ AGENT, RIVAL }) do
			local near, far = AddFlag(owner, 5), AddFlag(owner, 6)

			near:SetFogState(VISIBLE)
			far:SetFogState(VISIBLE)
			assert.equal(VISIBLE, near.m_eVisibility)
			assert.equal(HIDDEN, far.m_eVisibility)
		end
	end)

	it("hide a spy and a stealthy unit beside the viewer", function()
		LoadFlags()
		seen[YOU] = { [5] = true, [6] = true }

		local spy, submarine = AddFlag(AGENT, 5, { isSpy = true }), AddFlag(AGENT, 6, { isStealthy = true })

		spy:SetFogState(VISIBLE)
		submarine:SetFogState(VISIBLE)
		assert.equal(HIDDEN, spy.m_eVisibility)
		assert.equal(HIDDEN, submarine.m_eVisibility)

		isFound = true
		submarine:SetFogState(VISIBLE)
		assert.equal(VISIBLE, submarine.m_eVisibility)
	end)

	it("show the viewer's own units, spies too", function()
		LoadFlags()

		local spy = AddFlag(YOU, 5, { isSpy = true })

		spy:SetFogState(VISIBLE)
		assert.equal(VISIBLE, spy.m_eVisibility)
	end)

	it("follow the local player before the first switch", function()
		env.ExposedMembers.SentientSystemsAgents.viewerID = nil
		LoadFlags()
		seen[AGENT] = { [5] = true }

		local flag = AddFlag(RIVAL, 5)

		flag:SetFogState(VISIBLE)
		assert.equal(VISIBLE, flag.m_eVisibility)
	end)

	it("leave the game's other calls alone", function()
		LoadFlags()
		seen[YOU] = { [5] = true }

		local flag, gone = AddFlag(AGENT, 5), AddFlag(AGENT, 6, { isGone = true })

		flag:SetFogState(HIDDEN)
		gone:SetFogState(VISIBLE)
		assert.equal(HIDDEN, flag.m_eVisibility)
		assert.equal(VISIBLE, gone.m_eVisibility)
	end)

	it("follow a unit that walks out of sight or into it", function()
		for _, name in ipairs({ "UnitMoved", "UnitMoveComplete" }) do
			LoadFlags()
			seen[YOU] = { [5] = true }

			local trader, scout, gone = AddFlag(AGENT, 5), AddFlag(RIVAL, 7), AddFlag(AGENT, 9, { isGone = true })

			trader:SetFogState(VISIBLE)
			scout:SetFogState(VISIBLE)
			assert.equal(VISIBLE, trader.m_eVisibility)
			assert.equal(HIDDEN, scout.m_eVisibility)

			seen[YOU] = { [7] = true }
			env.Events[name].Fire(AGENT, 5)
			env.Events[name].Fire(RIVAL, 7)
			env.Events[name].Fire(AGENT, 8)
			env.Events[name].Fire(AGENT, 9)
			assert.equal(HIDDEN, trader.m_eVisibility)
			assert.equal(VISIBLE, scout.m_eVisibility)
			assert.is_nil(gone.m_eVisibility)
			env.Unsubscribe()
		end
	end)

	it("stay up at a switch that keeps the viewer", function()
		env.ExposedMembers.SentientSystemsAgents.viewerID = AGENT
		LoadFlags()
		env.OnLocalPlayerChanged(RIVAL, AGENT)
		assert.equal(0, resets)

		env.ExposedMembers.SentientSystemsAgents.viewerID = YOU
		env.OnLocalPlayerChanged(YOU, AGENT)
		env.OnLocalPlayerChanged(AGENT, YOU)
		assert.equal(1, resets)
	end)

	it("stop checking moves when the screen closes", function()
		LoadFlags()
		assert.is_true(env.subscribed)
		seen[YOU] = { [5] = true }

		local flag = AddFlag(AGENT, 5)

		flag:SetFogState(VISIBLE)
		seen[YOU] = {}
		env.Unsubscribe()
		env.Events.UnitMoved.Fire(AGENT, 5)
		env.Events.UnitMoveComplete.Fire(AGENT, 5)

		assert.is_false(env.subscribed)
		assert.equal(VISIBLE, flag.m_eVisibility)
	end)

	it("replace the script only in games from the lobby, after the mode's", function()
		local file = assert(io.open(MODINFO))
		local action = file:read("*a"):match('<ReplaceUIScript (id="SentientSystemsAgents_UnitFlagManager".-)</ReplaceUIScript>')

		file:close()

		assert.is_truthy(action:find('criteria="SentientSystemsAgents_FromLobby"', 1, true))
		assert.is_truthy(action:find("<LoadOrder>1000</LoadOrder>", 1, true))
		assert.is_truthy(action:find("<LuaContext>UnitFlagManager</LuaContext>", 1, true))
	end)
end)
