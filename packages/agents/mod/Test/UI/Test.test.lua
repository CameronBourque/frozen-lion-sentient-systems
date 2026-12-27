local Game = require("Game")

local STACK = "/FrontEnd/MainMenu/MainMenuOptionStack"

local env
local stack
local entry
local events
local shutdown
local calls
local refused
local inSession
local sounds
local loaded
local opened

local function Animation()
	local animation = { plays = 0, progress = 0, reversing = false }

	function animation:GetPauseTime()
		return self.pause
	end

	function animation:SetPauseTime(pause)
		self.pause = pause
	end

	function animation:SetSpeed(speed)
		self.speed = speed
	end

	function animation:GetProgress()
		return self.progress
	end

	function animation:SetProgress(progress)
		self.progress = progress
	end

	function animation:SetToBeginning()
		self.progress = 0
	end

	function animation:IsReversing()
		return self.reversing
	end

	function animation:Play()
		self.plays = self.plays + 1
	end

	function animation:Stop()
		self.stopped = true
	end

	function animation:RegisterAnimCallback(callback)
		self.callback = callback
	end

	return animation
end

local function MenuOption(name, pause)
	local flag = Animation()

	flag.pause = pause

	return {
		name = name,
		GetChildren = function()
			return { flag }
		end,
	}
end

local function Names()
	local names = {}

	for i, child in ipairs(stack.children) do
		names[i] = child.name
	end

	return names
end

local function RemoveEntry()
	for i, child in ipairs(stack.children) do
		if child == entry.Top then
			table.remove(stack.children, i)
		end
	end
end

local function Event(name)
	local handlers = {}

	events[name] = handlers

	return {
		Add = function(handler)
			handlers[#handlers + 1] = handler
		end,
		Remove = function(handler)
			for i, added in ipairs(handlers) do
				if added == handler then
					table.remove(handlers, i)
				end
			end
		end,
	}
end

local function Fire(name, argument)
	for _, handler in ipairs(events[name]) do
		handler(argument)
	end
end

local function FireShow()
	Fire("UpdateFiraxisLiveState")
end

local function CountHandlers()
	local count = 0

	for _, handlers in pairs(events) do
		count = count + #handlers
	end

	return count
end

local function AddCall(name)
	return function(...)
		calls[#calls + 1] = { name, ... }
	end
end

local function CountCalls(name)
	local count = 0

	for _, call in ipairs(calls) do
		if call[1] == name then
			count = count + 1
		end
	end

	return count
end

-- What the start of a game reads and calls.
local function AddGameSetup()
	env.GameModeTypes = { INTERNET = "internet" }
	env.ServerType = { SERVER_TYPE_STEAM = "steam" }
	env.SlotStatus = { SS_TAKEN = "taken", SS_COMPUTER = "computer" }
	env.DB = {
		MakeHash = function(name)
			return "hash of " .. name
		end,
	}
	env.GameConfiguration = { SetToDefaults = AddCall("SetToDefaults"), SetValue = AddCall("SetValue") }
	env.MapConfiguration = { SetValue = AddCall("SetMapValue") }
	env.PlayerConfigurations = {}

	for id = 0, 5 do
		env.PlayerConfigurations[id] = {
			SetSlotStatus = function(_, status)
				calls[#calls + 1] = { "SetSlotStatus", id, status }
			end,
			SetValue = function(_, key, value)
				calls[#calls + 1] = { "SetPlayerValue", id, key, value }
			end,
		}
	end

	for _, name in ipairs({
		"BuildHeadlessGameSetup", "RebuildPlayerParameters", "GameSetup_RefreshParameters", "ReleasePlayerParameters",
		"HideGameSetup",
	}) do
		env[name] = AddCall(name)
	end

	env.Network = {
		IsInSession = function()
			return inSession
		end,
		HostGame = function(serverType)
			calls[#calls + 1] = { "HostGame", serverType }
			inSession = not refused
		end,
		LaunchGame = AddCall("LaunchGame"),
	}
end

-- The game moves its own entries to the end, then fires the event.
local function RebuildMenu()
	RemoveEntry()
	table.insert(stack.children, 1, entry.Top)
	FireShow()
end

local function MoveFlag(progress, reversing)
	local flag = entry.FlagAnim

	flag.progress = progress
	flag.reversing = reversing
	flag.callback(flag)

	return flag
end

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	entry = nil
	events = {}
	calls = {}
	refused = false
	inSession = false
	shutdown = nil
	sounds = {}
	loaded = {}
	opened = {}
	stack = {
		children = { MenuOption("SinglePlayer", 1.5), MenuOption("Multiplayer", 2), MenuOption("Options", 2.5) },
		sized = 0,
	}

	function stack:GetChildren()
		return self.children
	end

	function stack:AddChildAtIndex(control, index)
		RemoveEntry()
		table.insert(self.children, index + 1, control)
	end

	function stack:CalculateSize()
		self.sized = self.sized + 1
	end

	env.Mouse = { eMouseEnter = "enter", eLClick = "click" }
	env.PopupPriority = { Current = "current" }
	env.UIManager = {
		QueuePopup = function(_, screen, priority)
			opened[#opened + 1] = { screen = screen, priority = priority }
		end,
	}
	env.UI = {
		PlaySound = function(name)
			sounds[#sounds + 1] = name
		end,
	}
	env.LuaEvents = {
		UpdateFiraxisLiveState = Event("UpdateFiraxisLiveState"),
		SentientSystemsAgents_StartGame = Event("StartGame"),
	}
	env.Events = { FinishedGameplayContentConfigure = Event("Configured") }
	AddGameSetup()
	env.ContextPtr = {
		LookUpControl = function(_, path)
			return path == STACK and stack or nil
		end,
		BuildInstanceForControl = function(_, name, instance, parent)
			assert.equal("MenuEntry", name)

			entry = instance
			instance.Top = { name = "SentientSystems" }
			instance.FlagAnim = Animation()
			instance.LabelAlphaAnim = Animation()
			instance.Button = {
				callbacks = {},
				RegisterCallback = function(self, event, callback)
					self.callbacks[event] = callback
				end,
			}
			parent.children[#parent.children + 1] = instance.Top
		end,
		LoadNewContext = function(_, name)
			loaded[#loaded + 1] = name

			return name .. " screen"
		end,
		SetShutdown = function(_, handler)
			shutdown = handler
		end,
	}
end)

describe("the main menu entry", function()
	it("goes after Multiplayer", function()
		Game.run(env, "UI/Test.lua")

		assert.same({ "SinglePlayer", "Multiplayer", "SentientSystems", "Options" }, Names())
		assert.equal(1, stack.sized)
	end)

	it("goes back after Multiplayer each time the menu is rebuilt", function()
		Game.run(env, "UI/Test.lua")
		RebuildMenu()
		RebuildMenu()

		assert.same({ "SinglePlayer", "Multiplayer", "SentientSystems", "Options" }, Names())
	end)

	it("plays the menu's sound under the mouse", function()
		Game.run(env, "UI/Test.lua")
		entry.Button.callbacks.enter()

		assert.same({ "Main_Menu_Mouse_Over" }, sounds)
	end)

	it("opens the lobby, and loads it only once", function()
		Game.run(env, "UI/Test.lua")
		assert.same({}, loaded)

		entry.Button.callbacks.click()
		entry.Button.callbacks.click()

		local lobby = { screen = "SentientSystemsAgents_Lobby screen", priority = "current" }

		assert.same({ "SentientSystemsAgents_Lobby" }, loaded)
		assert.same({ lobby, lobby }, opened)
	end)

	it("stops listening when the front end closes", function()
		Game.run(env, "UI/Test.lua")
		assert.equal(3, CountHandlers())

		shutdown()

		assert.equal(0, CountHandlers())
	end)

	it("prints a warning and adds nothing when the menu has no list of entries", function()
		stack = nil

		Game.run(env, "UI/Test.lua")

		assert.same({ "SentientSystemsAgents found no main menu to add its entry to" }, env.printed)
		assert.equal(0, CountHandlers())
	end)
end)

describe("the main menu entry's animation", function()
	before_each(function()
		Game.run(env, "UI/Test.lua")
	end)

	it("starts between Multiplayer's and the next entry's, with the label after the flag", function()
		assert.is_near(2.09, entry.FlagAnim.pause, 0.0001)
		assert.is_near(2.29, entry.LabelAlphaAnim.pause, 0.0001)
		assert.equal(1, entry.FlagAnim.plays)
		assert.equal(1, entry.LabelAlphaAnim.plays)
	end)

	it("plays again from its start when the menu is rebuilt", function()
		MoveFlag(0.7, false)
		RebuildMenu()

		assert.equal(2, entry.FlagAnim.plays)
		assert.equal(2, entry.LabelAlphaAnim.plays)
		assert.equal(0, entry.FlagAnim.progress)
		assert.equal(4, entry.FlagAnim.speed)
	end)

	it("doesn't play again when the menu shows without a rebuild", function()
		FireShow()

		assert.equal(1, entry.FlagAnim.plays)
	end)

	it("still plays when Multiplayer has no flag", function()
		stack.children[2].GetChildren = function()
			return {}
		end
		RebuildMenu()

		assert.equal(2, entry.FlagAnim.plays)
		assert.is_near(0.09, entry.FlagAnim.pause, 0.0001)
	end)

	it("plays the notch sound as the flag starts out", function()
		MoveFlag(0.05, false)

		assert.same({ "Main_Menu_Expand_Notch" }, sounds)
	end)

	it("slows down near the end and as the flag turns back", function()
		assert.equal(4, MoveFlag(0.5, false).speed)
		assert.equal(0.9, MoveFlag(0.7, false).speed)
		assert.equal(0.4, MoveFlag(0.02, true).speed)
	end)

	it("stops where the menu's own entries rest", function()
		assert.is_nil(MoveFlag(0.1, true).stopped)

		local flag = MoveFlag(0.25, true)

		assert.is_true(flag.stopped)
		assert.equal(0.2, flag.progress)
	end)
end)

describe("a game started from the lobby", function()
	local SEATS = { "Human", "Human", "Agent", "AI", "AI", "AI" }

	before_each(function()
		Game.run(env, "UI/Test.lua")
	end)

	it("is a private hosted game with no turn timer, on a map for the lobby's seats, with a mark for each human and agent", function()
		Fire("StartGame", SEATS)

		assert.same({
			{ "SetToDefaults", "internet" },
			{ "SetValue", "RULESET" },
			{ "SetValue", "PRIVATE_GAME", true },
			{ "SetValue", "TURN_TIMER_TYPE", "hash of TURNTIMER_NONE" },
			{ "SetMapValue", "MAP_SIZE", "hash of MAPSIZE_SMALL" },
			{ "BuildHeadlessGameSetup" },
			{ "RebuildPlayerParameters", true },
			{ "GameSetup_RefreshParameters" },
			{ "ReleasePlayerParameters" },
			{ "HideGameSetup" },
			{ "SetSlotStatus", 0, "taken" },
			{ "SetPlayerValue", 0, "SENTIENT_SYSTEMS_HUMAN", true },
			{ "SetSlotStatus", 1, "taken" },
			{ "SetPlayerValue", 1, "SENTIENT_SYSTEMS_HUMAN", true },
			{ "SetSlotStatus", 2, "taken" },
			{ "SetPlayerValue", 2, "SENTIENT_SYSTEMS_AGENT", true },
			{ "SetSlotStatus", 3, "computer" },
			{ "SetSlotStatus", 4, "computer" },
			{ "SetSlotStatus", 5, "computer" },
			{ "HostGame", "steam" },
		}, calls)
	end)

	it("launches once, when the game is configured", function()
		Fire("StartGame", SEATS)
		assert.equal(0, CountCalls("LaunchGame"))

		Fire("Configured", { Success = true })
		Fire("Configured", { Success = true })

		assert.equal(1, CountCalls("LaunchGame"))
	end)

	it("doesn't launch when the configuration failed", function()
		Fire("StartGame", SEATS)
		Fire("Configured", { Success = false })

		assert.equal(0, CountCalls("LaunchGame"))
	end)

	it("doesn't launch after the session ended", function()
		Fire("StartGame", SEATS)
		inSession = false
		Fire("Configured", { Success = true })

		assert.equal(0, CountCalls("LaunchGame"))
	end)

	it("hosts only once for a double click", function()
		Fire("StartGame", SEATS)
		Fire("StartGame", SEATS)

		assert.equal(1, CountCalls("HostGame"))
	end)

	it("doesn't launch a game that the lobby didn't start", function()
		inSession = true
		Fire("Configured", { Success = true })

		assert.same({}, calls)
	end)

	it("doesn't launch another game after a refused host, and can start again", function()
		refused = true
		Fire("StartGame", SEATS)
		inSession = true
		Fire("Configured", { Success = true })
		assert.equal(0, CountCalls("LaunchGame"))

		refused = false
		inSession = false
		Fire("StartGame", SEATS)
		Fire("Configured", { Success = true })

		assert.equal(1, CountCalls("LaunchGame"))
	end)
end)
