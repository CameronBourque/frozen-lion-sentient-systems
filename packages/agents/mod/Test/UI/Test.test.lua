local Game = require("Game")

local STACK = "/FrontEnd/MainMenu/MainMenuOptionStack"

local env
local stack
local handlers
local shutdown
local sounds

local function Position()
	for i, child in ipairs(stack.children) do
		if child == "SentientSystems" then
			return i
		end
	end
end

-- The game moves its own entries to the end, then fires the event.
local function ShowMenu()
	local entry = table.remove(stack.children, Position())

	table.insert(stack.children, 1, entry)

	for _, handler in ipairs(handlers) do
		handler()
	end
end

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	handlers = {}
	shutdown = nil
	sounds = {}
	stack = { children = { "SinglePlayer", "Multiplayer", "Options" }, sized = 0 }

	function stack:AddChildAtIndex(control, index)
		local at = Position()

		if at then
			table.remove(self.children, at)
		end

		table.insert(self.children, index + 1, control)
	end

	function stack:CalculateSize()
		self.sized = self.sized + 1
	end

	env.Mouse = { eMouseEnter = "enter" }
	env.UI = {
		PlaySound = function(name)
			sounds[#sounds + 1] = name
		end,
	}
	env.LuaEvents = {
		UpdateFiraxisLiveState = {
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
		},
	}
	env.ContextPtr = {
		LookUpControl = function(_, path)
			return path == STACK and stack or nil
		end,
		BuildInstanceForControl = function(_, name, instance, parent)
			assert.equal("MenuEntry", name)

			instance.Top = "SentientSystems"
			instance.Button = {
				callbacks = {},
				RegisterCallback = function(self, event, callback)
					self.callbacks[event] = callback
				end,
			}
			env.button = instance.Button
			parent.children[#parent.children + 1] = instance.Top
		end,
		SetShutdown = function(_, handler)
			shutdown = handler
		end,
	}
end)

describe("the main menu entry", function()
	it("goes after Multiplayer", function()
		Game.run(env, "UI/Test.lua")

		assert.same({ "SinglePlayer", "Multiplayer", "SentientSystems", "Options" }, stack.children)
		assert.equal(1, stack.sized)
	end)

	it("goes back after Multiplayer each time the menu shows", function()
		Game.run(env, "UI/Test.lua")
		ShowMenu()
		ShowMenu()

		assert.same({ "SinglePlayer", "Multiplayer", "SentientSystems", "Options" }, stack.children)
	end)

	it("plays the menu's sound under the mouse", function()
		Game.run(env, "UI/Test.lua")
		env.button.callbacks.enter()

		assert.same({ "Main_Menu_Mouse_Over" }, sounds)
	end)

	it("stops listening when the front end closes", function()
		Game.run(env, "UI/Test.lua")
		shutdown()

		assert.same({}, handlers)
	end)

	it("prints a warning and adds nothing when the menu has no list of entries", function()
		stack = nil

		Game.run(env, "UI/Test.lua")

		assert.same({ "SentientSystemsAgents found no main menu to add its entry to" }, env.printed)
		assert.same({}, handlers)
	end)
end)
