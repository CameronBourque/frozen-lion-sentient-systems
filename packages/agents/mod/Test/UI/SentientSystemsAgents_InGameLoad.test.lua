local Game = require("Game")

local MODINFO = "packages/agents/mod/SentientSystemsAgents.modinfo"
local TOOLTIP = "LOC_GAME_MENU_LOAD_TOOLTIP"

local env
local cache
local exits
local handlers
local shutdown
local stack
local button
local controls
local opened
local sounds
local online
local hosted
local marks

local function Event(name)
	return {
		Add = function(handler)
			assert.is_nil(handlers[name])

			handlers[name] = handler
		end,
		Remove = function(handler)
			if handlers[name] == handler then
				handlers[name] = nil
			end
		end,
	}
end

local function Control(id)
	return {
		GetID = function()
			return id
		end,
		SetHide = function(self, hidden)
			self.hidden = hidden
		end,
	}
end

local function Button()
	local control = Control("Button")

	control.callbacks = {}

	function control:RegisterCallback(event, callback)
		self.callbacks[event] = callback
	end

	function control:SetDisabled(disabled)
		self.disabled = disabled
	end

	function control:SetToolTipString(tooltip)
		self.tooltip = tooltip
	end

	return control
end

local function Stack(...)
	local children = {}

	for i, id in ipairs({ ... }) do
		children[i] = Control(id)
	end

	return {
		children = children,
		GetChildren = function()
			return children
		end,
		AddChildAtIndex = function(_, control, index)
			for i, child in ipairs(children) do
				if child == control then
					table.remove(children, i)
				end
			end

			table.insert(children, index + 1, control)
		end,
	}
end

local function Names()
	local names = {}

	for i, child in ipairs(stack.children) do
		names[i] = child:GetID()
	end

	return names
end

local function LoadScript()
	Game.run(env, "UI/SentientSystemsAgents_InGameLoad.lua")
end

local function OpenMenu()
	LoadScript()

	if handlers.shown then
		handlers.shown()
	end
end

setup(function()
	Game.addMod(MODINFO)
end)

before_each(function()
	cache = {}
	exits = 0
	handlers = {}
	button = nil
	opened = {}
	sounds = {}
	online = true
	hosted = true
	marks = { [0] = "SENTIENT_SYSTEMS_HUMAN", [1] = "SENTIENT_SYSTEMS_AGENT", [2] = "SENTIENT_SYSTEMS_AGENT" }
	stack = Stack("ReturnButton", "SaveGameButton", "LoadGameButton", "OptionsButton")
	controls = {
		["/InGame/TopOptionsMenu/MainStack"] = stack,
		["/InGame/TopOptionsMenu/PauseWindow"] = Control("PauseWindow"),
		["/InGame/TopOptionsMenu/LoadGameMenu"] = Control("LoadGameMenu"),
	}
	env = Game.new()
	env.Mouse = { eMouseEnter = "enter", eLClick = "click" }
	env.PopupPriority = { Current = "current" }
	env.Locale = {
		Lookup = function(key)
			return key
		end,
	}
	env.UI = {
		PlaySound = function(name)
			sounds[#sounds + 1] = name
		end,
	}
	env.UIManager = {
		QueuePopup = function(_, screen, priority)
			opened[#opened + 1] = { screen:GetID(), priority }
		end,
	}
	env.Network = {
		IsInternetLobbyServiceAvailable = function()
			return online
		end,
	}
	env.GameConfiguration = {
		IsNetworkMultiplayer = function()
			return hosted
		end,
		GetParticipatingPlayerIDs = function()
			return { 0, 1, 2, 3 }
		end,
	}
	env.PlayerConfigurations = {}

	for playerID = 0, 3 do
		env.PlayerConfigurations[playerID] = {
			GetValue = function(_, mark)
				return marks[playerID] == mark
			end,
		}
	end

	env.Events = {
		ExitToMainMenu = function()
			exits = exits + 1
		end,
		SteamServersConnected = Event("connected"),
		SteamServersDisconnected = Event("disconnected"),
	}
	env.LuaEvents = {
		GameDebug_AddValue = function(name, key, value)
			cache[name] = cache[name] or {}
			cache[name][key] = value
		end,
		InGameTopOptionsMenu_Show = Event("shown"),
		SentientSystemsAgents_LoadGame = Event("load"),
	}
	env.ContextPtr = {
		LookUpControl = function(_, path)
			return controls[path]
		end,
		BuildInstanceForControl = function(_, name, instance, parent)
			assert.equal("LoadGameEntry", name)

			button = Button()
			instance.Button = button
			parent.children[#parent.children + 1] = button
		end,
		SetShutdown = function(_, handler)
			shutdown = handler
		end,
	}
end)

describe("the pause menu's load button", function()
	it("goes after Save Game", function()
		OpenMenu()

		assert.same({ "ReturnButton", "SaveGameButton", "Button", "LoadGameButton", "OptionsButton" }, Names())
	end)

	it("is added only once, when the menu first shows", function()
		LoadScript()
		assert.is_nil(button)

		handlers.shown()
		handlers.shown()
		assert.equal(5, #stack.children)
	end)

	it("stays at the end when another mod's menu has no Save Game", function()
		stack = Stack("ReturnButton", "OptionsButton")
		controls["/InGame/TopOptionsMenu/MainStack"] = stack
		OpenMenu()

		assert.same({ "ReturnButton", "OptionsButton", "Button" }, Names())
	end)

	it("opens the pause menu's load screen in place of the menu", function()
		OpenMenu()
		button.callbacks.click()

		assert.is_true(controls["/InGame/TopOptionsMenu/PauseWindow"].hidden)
		assert.same({ { "LoadGameMenu", "current" } }, opened)
	end)

	it("plays the menu's sound under the mouse", function()
		OpenMenu()
		button.callbacks.enter()

		assert.same({ "Main_Menu_Mouse_Over" }, sounds)
	end)

	it("is on with a connection, with the game's tooltip", function()
		OpenMenu()

		assert.is_false(button.disabled)
		assert.equal(TOOLTIP, button.tooltip)
	end)

	it("follows the connection as it drops and comes back", function()
		OpenMenu()

		online = false
		handlers.disconnected()
		assert.is_true(button.disabled)
		assert.truthy(button.tooltip:find("Go online in Steam", 1, true))

		online = true
		handlers.connected()
		assert.is_false(button.disabled)
		assert.equal(TOOLTIP, button.tooltip)
	end)

	it("checks the connection each time the menu shows", function()
		OpenMenu()
		online = false
		handlers.shown()

		assert.is_true(button.disabled)
	end)

	it("isn't there with several people", function()
		marks[2] = "SENTIENT_SYSTEMS_HUMAN"
		OpenMenu()

		assert.is_nil(button)
	end)

	it("isn't there in a game that isn't hosted, which has the game's own", function()
		hosted = false
		OpenMenu()

		assert.is_nil(button)
	end)

	it("prints a warning when there is no pause menu, and still hands over a load", function()
		controls = {}
		OpenMenu()

		assert.same({ "SentientSystemsAgents found no pause menu to add Load Game to" }, env.printed)
		assert.is_function(handlers.load)
	end)
end)

describe("a load in a game", function()
	it("keeps the save for the main menu, and exits to it", function()
		local file = { Name = "turn 5" }

		LoadScript()
		handlers.load(file)

		assert.same({ SentientSystemsAgents_PendingLoad = { file = file } }, cache)
		assert.equal(1, exits)
	end)

	it("stays in the game when the save can't be kept, and reports the error", function()
		env.LuaEvents.GameDebug_AddValue = function()
			error("no cache", 0)
		end
		LoadScript()
		handlers.load({})

		assert.equal(0, exits)
		assert.same({ "[SENTIENTSYSTEMS] ERROR HandOverLoad no cache" }, env.printed)
	end)

	it("changes only the games from the lobby", function()
		local file = assert(io.open(MODINFO))
		local text = file:read("*a")

		file:close()

		for _, action in ipairs({ "ReplaceUIScript id=\"SentientSystemsAgents_LoadGameMenu\"", "AddUserInterfaces id=\"SentientSystemsAgents_InGameLoad\"" }) do
			assert.is_truthy(text:find("<" .. action .. " criteria=\"SentientSystemsAgents_FromLobby\">", 1, true))
		end
	end)
end)

describe("the in-game load script", function()
	for _, people in ipairs({ "one person", "several people" }) do
		it("stops listening when the game closes, with " .. people, function()
			marks[2] = people == "several people" and "SENTIENT_SYSTEMS_HUMAN" or nil
			OpenMenu()
			shutdown()

			assert.same({}, handlers)
		end)
	end
end)
