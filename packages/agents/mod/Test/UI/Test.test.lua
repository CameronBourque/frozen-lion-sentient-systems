local Game = require("Game")

local STACK = "/FrontEnd/MainMenu/MainMenuOptionStack"

local env
local stack
local entry
local events
local shutdown
local sounds
local loaded
local opened
local frequency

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

local function Fire(name)
	for _, handler in ipairs(events[name]) do
		handler()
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
	shutdown = nil
	sounds = {}
	loaded = {}
	opened = {}
	frequency = 5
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
	env.Options = {
		GetUserOption = function()
			return frequency
		end,
		SetUserOption = function(_, _, value)
			frequency = value
		end,
	}
	env.Events = { FinishedGameplayContentConfigure = Event("FinishedGameplayContentConfigure") }
	env.LuaEvents = {
		SentientSystemsAgents_HostGame = Event("SentientSystemsAgents_HostGame"),
		SentientSystemsAgents_LoadGame = Event("SentientSystemsAgents_LoadGame"),
		UpdateFiraxisLiveState = Event("UpdateFiraxisLiveState"),
		GameDebug_AddValue = function() end,
		GameDebug_GetValues = function() end,
		GameDebug_Return = Event("GameDebug_Return"),
	}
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
		assert.equal(5, CountHandlers())

		shutdown()

		assert.equal(0, CountHandlers())
	end)

	it("prints a warning when the menu has no list of entries, and still starts games", function()
		stack = nil

		Game.run(env, "UI/Test.lua")

		assert.same({ "SentientSystemsAgents found no main menu to add its entry to" }, env.printed)
		assert.equal(1, #events.UpdateFiraxisLiveState)
		assert.equal(1, #events.SentientSystemsAgents_LoadGame)
	end)
end)

describe("the game's autosave in the main menu", function()
	it("is put back when a crash left it off", function()
		frequency = 900005
		Game.run(env, "UI/Test.lua")

		assert.equal(5, frequency)
	end)

	it("doesn't change otherwise", function()
		for _, value in ipairs({ 1, 100, 999999 }) do
			frequency = value
			Game.run(env, "UI/Test.lua")

			assert.equal(value, frequency)
		end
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

describe("the front-end scripts", function()
	local MOD = "packages/agents/mod/"

	local function Read(path)
		local file = assert(io.open(MOD .. path))
		local text = file:read("*a")

		file:close()

		return text
	end

	-- After a game: docs/findings/lua/front-end/mod-lua.md
	it("include only the mod's files that are imported in every game too", function()
		local modinfo = Read("SentientSystemsAgents.modinfo")
		local frontEnd = modinfo:match("<FrontEndActions>.-</FrontEndActions>")
		local inGame = modinfo:match("<ImportFiles id=\"SentientSystemsAgents_SharedScripts\">.-</ImportFiles>")
		local checked, missing = 0, {}

		for path in frontEnd:gmatch("<File>(UI/[%w_]+%.lua)</File>") do
			for name in Read(path):gmatch("include%(\"(SentientSystems[%w_]+)\"%)") do
				checked = checked + 1

				if not inGame:find("<File>UI/" .. name .. ".lua</File>", 1, true) then
					missing[#missing + 1] = name
				end
			end
		end

		assert.is_true(checked > 0)
		assert.same({}, missing)
	end)
end)
