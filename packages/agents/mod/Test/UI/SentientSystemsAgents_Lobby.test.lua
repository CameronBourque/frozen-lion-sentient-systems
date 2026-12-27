local Game = require("Game")

local env
local rows
local closed
local started
local onInput
local onShow
local shutdown
local online
local steamEvents

local function Button()
	return {
		callbacks = {},
		RegisterCallback = function(self, event, callback)
			self.callbacks[event] = callback
		end,
		SetText = function(self, text)
			self.text = text
		end,
		SetDisabled = function(self, disabled)
			self.disabled = disabled
		end,
		SetToolTipString = function(self, text)
			self.tooltip = text
		end,
	}
end

local function SteamEvent(name)
	return {
		Add = function(handler)
			steamEvents[name] = handler
		end,
		Remove = function(handler)
			assert.equal(steamEvents[name], handler)

			steamEvents[name] = nil
		end,
	}
end

local function PullDown()
	local button = Button()

	return {
		entries = {},
		GetButton = function()
			return button
		end,
		BuildEntry = function(self, name, entry)
			assert.equal("InstanceOne", name)

			entry.Button = Button()
			self.entries[#self.entries + 1] = entry.Button
		end,
		CalculateInternals = function(self)
			self.calculated = true
		end,
		SetHide = function(self, hidden)
			self.hidden = hidden
		end,
	}
end

local function Label()
	return {
		SetText = function(self, text)
			self.text = text
		end,
		SetHide = function(self, hidden)
			self.hidden = hidden
		end,
	}
end

local function Press(message, key)
	return onInput({
		GetMessageType = function()
			return message
		end,
		GetKey = function()
			return key
		end,
	})
end

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

before_each(function()
	env = Game.new()
	rows = {}
	closed = {}
	started = {}
	online = true
	steamEvents = {}
	env.Mouse = { eLClick = "click" }
	env.KeyEvents = { KeyUp = "up", KeyDown = "down" }
	env.Keys = { VK_ESCAPE = "escape", VK_RETURN = "return" }
	env.UIManager = {
		DequeuePopup = function(_, screen)
			closed[#closed + 1] = screen
		end,
	}
	env.LuaEvents = {
		SentientSystemsAgents_StartGame = function(seats)
			started[#started + 1] = { unpack(seats) }
		end,
	}
	env.Network = {
		IsInternetLobbyServiceAvailable = function()
			return online
		end,
	}
	env.Events = {
		SteamServersConnected = SteamEvent("connected"),
		SteamServersDisconnected = SteamEvent("disconnected"),
	}
	env.Controls = {
		BackButton = Button(),
		StartButton = Button(),
		SeatStack = {
			CalculateSize = function(self)
				self.calculated = true
			end,
		},
	}
	env.ContextPtr = {
		BuildInstanceForControl = function(_, name, row, parent)
			assert.equal("Seat", name)
			assert.equal(env.Controls.SeatStack, parent)

			row.Number = Label()
			row.You = Label()
			row.Player = PullDown()
			rows[#rows + 1] = row
		end,
		SetInputHandler = function(_, handler, takesStruct)
			assert.is_true(takesStruct)

			onInput = handler
		end,
		SetShowHandler = function(_, handler)
			onShow = handler
		end,
		SetShutdown = function(_, handler)
			shutdown = handler
		end,
	}

	Game.run(env, "UI/SentientSystemsAgents_Lobby.lua")
end)

describe("the lobby's seats", function()
	it("has a numbered row for each player of a default game", function()
		assert.equal(6, #rows)
		assert.equal("Seat 1", rows[1].Number.text)
		assert.equal("Seat 6", rows[6].Number.text)
		assert.is_true(env.Controls.SeatStack.calculated)
	end)

	it("keeps the first seat yours", function()
		assert.is_false(rows[1].You.hidden)
		assert.is_true(rows[1].Player.hidden)
	end)

	it("starts every other seat as an AI", function()
		for i = 2, 6 do
			assert.is_true(rows[i].You.hidden)
			assert.is_false(rows[i].Player.hidden)
			assert.equal("AI", rows[i].Player:GetButton().text)
		end
	end)

	it("offers a human, an agent, and an AI", function()
		local texts = {}

		for i, choice in ipairs(rows[2].Player.entries) do
			texts[i] = choice.text
		end

		assert.same({ "Human", "Agent", "AI" }, texts)
		assert.is_true(rows[2].Player.calculated)
	end)

	it("changes only the seat you pick a player for", function()
		rows[3].Player.entries[2].callbacks.click()

		assert.equal("AI", rows[2].Player:GetButton().text)
		assert.equal("Agent", rows[3].Player:GetButton().text)

		rows[3].Player.entries[3].callbacks.click()

		assert.equal("AI", rows[3].Player:GetButton().text)
	end)
end)

describe("starting a game", function()
	it("sends you and an AI in every other seat by default", function()
		assert.same({}, started)

		env.Controls.StartButton.callbacks.click()

		assert.same({ { "Human", "AI", "AI", "AI", "AI", "AI" } }, started)
	end)

	it("sends the players you picked, and keeps the lobby open", function()
		rows[2].Player.entries[1].callbacks.click()
		rows[4].Player.entries[1].callbacks.click()
		rows[4].Player.entries[3].callbacks.click()
		rows[6].Player.entries[2].callbacks.click()
		env.Controls.StartButton.callbacks.click()

		assert.same({ { "Human", "Human", "AI", "AI", "AI", "Agent" } }, started)
		assert.same({}, closed)
	end)
end)

describe("the start button", function()
	local start

	before_each(function()
		start = env.Controls.StartButton
	end)

	it("works while the game is online, with no tooltip", function()
		onShow()

		assert.is_false(start.disabled)
		assert.is_nil(start.tooltip)
	end)

	it("is off when the lobby opens offline, and says what to do", function()
		online = false
		onShow()

		assert.is_true(start.disabled)
		assert.truthy(start.tooltip:find("sign in to your 2K account", 1, true))
	end)

	it("follows Steam while the lobby is open", function()
		onShow()
		online = false
		steamEvents.disconnected()
		assert.is_true(start.disabled)

		online = true
		steamEvents.connected()
		assert.is_false(start.disabled)
		assert.is_nil(start.tooltip)
	end)

	it("stops following Steam when the front end closes", function()
		shutdown()

		assert.same({}, steamEvents)
	end)
end)

describe("closing the lobby", function()
	it("closes with its button", function()
		env.Controls.BackButton.callbacks.click()

		assert.same({ env.ContextPtr }, closed)
	end)

	it("closes with Esc, and keeps the key from the menu", function()
		assert.is_true(Press("up", "escape"))
		assert.same({ env.ContextPtr }, closed)
	end)

	it("stays open for any other key, and for Esc going down", function()
		assert.is_false(Press("up", "return"))
		assert.is_false(Press("down", "escape"))
		assert.same({}, closed)
	end)
end)
