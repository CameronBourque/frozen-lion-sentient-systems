local Game = require("Game")

local env
local rows
local closed
local calls
local players
local inSession
local refused
local onInput
local onShow
local onHide
local shutdown
local online
local mode
local events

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

local function Event(name)
	return {
		Add = function(handler)
			events[name] = handler
		end,
		Remove = function(handler)
			assert.equal(events[name], handler)

			events[name] = nil
		end,
	}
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

-- The main menu does this each time it shows.
local function ResetConfiguration(newMode)
	mode = newMode

	for id = 0, 5 do
		players[id] = { status = "computer" }
	end
end

local function PlayerConfiguration(id)
	return {
		SetSlotStatus = function(_, status)
			players[id].status = status
		end,
		SetValue = function(_, key, value)
			players[id][key] = value
		end,
		GetValue = function(_, key)
			return players[id][key]
		end,
	}
end

local function AddGameSetup()
	env.GameModeTypes = { INTERNET = "internet" }
	env.ServerType = { SERVER_TYPE_STEAM = "steam" }
	env.SlotStatus = { SS_TAKEN = "taken", SS_COMPUTER = "computer" }
	env.DB = {
		MakeHash = function(name)
			return "hash of " .. name
		end,
	}
	env.GameConfiguration = {
		SetToDefaults = function(newMode)
			calls[#calls + 1] = { "SetToDefaults", newMode }
			ResetConfiguration(newMode)
		end,
		SetValue = AddCall("SetValue"),
		IsInternetMultiplayer = function()
			return mode == "internet"
		end,
	}
	env.MapConfiguration = { SetValue = AddCall("SetMapValue") }
	env.PlayerConfigurations = {}

	for id = 0, 5 do
		env.PlayerConfigurations[id] = PlayerConfiguration(id)
	end

	for _, name in ipairs({
		"BuildHeadlessGameSetup", "RebuildPlayerParameters", "ReleasePlayerParameters", "HideGameSetup",
	}) do
		env[name] = AddCall(name)
	end

	function env.GameSetup_RefreshParameters()
		calls[#calls + 1] = { "GameSetup_RefreshParameters" }

		for id = 0, 5 do
			players[id].refreshedAs = players[id].status
		end
	end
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

local function SeatTexts()
	local texts = {}

	for i, row in ipairs(rows) do
		texts[i] = row.Player:GetButton().text
	end

	return texts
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
	calls = {}
	players = {}
	inSession = false
	refused = false
	online = true
	events = {}
	env.Mouse = { eLClick = "click" }
	env.KeyEvents = { KeyUp = "up", KeyDown = "down" }
	env.Keys = { VK_ESCAPE = "escape", VK_RETURN = "return" }
	env.UIManager = {
		DequeuePopup = function(_, screen)
			closed[#closed + 1] = screen
		end,
	}
	env.Network = {
		IsInternetLobbyServiceAvailable = function()
			return online
		end,
		IsInSession = function()
			return inSession
		end,
		HostGame = function(serverType)
			calls[#calls + 1] = { "HostGame", serverType }
			inSession = not refused
		end,
		LaunchGame = AddCall("LaunchGame"),
	}
	env.Events = {
		SteamServersConnected = Event("connected"),
		SteamServersDisconnected = Event("disconnected"),
		FinishedGameplayContentConfigure = Event("configured"),
	}
	AddGameSetup()
	ResetConfiguration("single player")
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
		SetHideHandler = function(_, handler)
			onHide = handler
		end,
		SetShutdown = function(_, handler)
			shutdown = handler
		end,
	}

	Game.run(env, "UI/SentientSystemsAgents_Lobby.lua")
end)

describe("the lobby's setup", function()
	it("starts as a private hosted game with no turn timer, on a map for the lobby's seats", function()
		assert.same({}, calls)

		onShow()

		assert.same({
			{ "SetToDefaults", "internet" },
			{ "SetValue", "RULESET" },
			{ "SetValue", "PRIVATE_GAME", true },
			{ "SetValue", "TURN_TIMER_TYPE", "hash of TURNTIMER_NONE" },
			{ "SetMapValue", "MAP_SIZE", "hash of MAPSIZE_SMALL" },
			{ "BuildHeadlessGameSetup" },
			{ "RebuildPlayerParameters", true },
			{ "GameSetup_RefreshParameters" },
		}, calls)
	end)

	it("sets the seats after the refresh, which can reset them", function()
		onShow()

		assert.equal("computer", players[0].refreshedAs)
		assert.equal("taken", players[0].status)
	end)

	it("is released when the lobby hides", function()
		onShow()
		calls = {}
		onHide()

		assert.same({ { "ReleasePlayerParameters" }, { "HideGameSetup" } }, calls)
	end)

	it("starts over after the main menu reset the game", function()
		onShow()
		rows[2].Player.entries[2].callbacks.click()
		onHide()
		ResetConfiguration("single player")
		onShow()

		assert.equal(2, CountCalls("SetToDefaults"))
		assert.same({ "Human", "AI", "AI", "AI", "AI", "AI" }, SeatTexts())
	end)

	it("keeps your choices when the lobby shows again with no reset", function()
		onShow()
		rows[2].Player.entries[2].callbacks.click()
		onHide()
		onShow()

		assert.equal(1, CountCalls("SetToDefaults"))
		assert.equal(2, CountCalls("BuildHeadlessGameSetup"))
		assert.same({ "Human", "Agent", "AI", "AI", "AI", "AI" }, SeatTexts())
	end)

	it("isn't touched when the lobby shows again during a launch", function()
		onShow()
		env.Controls.StartButton.callbacks.click()
		calls = {}
		onShow()

		assert.same({}, calls)
	end)
end)

describe("the lobby's seats", function()
	before_each(function()
		onShow()
	end)

	it("has a numbered row for each player of a default game", function()
		assert.equal(6, #rows)
		assert.equal("Seat 1", rows[1].Number.text)
		assert.equal("Seat 6", rows[6].Number.text)
		assert.is_true(env.Controls.SeatStack.calculated)
	end)

	it("keeps the first seat yours", function()
		assert.is_false(rows[1].You.hidden)
		assert.is_true(rows[1].Player.hidden)
		assert.equal("taken", players[0].status)
		assert.is_true(players[0].SENTIENT_SYSTEMS_HUMAN)
		assert.is_false(players[0].SENTIENT_SYSTEMS_AGENT)
	end)

	it("starts every other seat as an AI", function()
		for i = 2, 6 do
			assert.is_true(rows[i].You.hidden)
			assert.is_false(rows[i].Player.hidden)
			assert.equal("AI", rows[i].Player:GetButton().text)
			assert.equal("computer", players[i - 1].status)
			assert.is_false(players[i - 1].SENTIENT_SYSTEMS_HUMAN)
			assert.is_false(players[i - 1].SENTIENT_SYSTEMS_AGENT)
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

	it("writes your pick to that seat's player only", function()
		rows[3].Player.entries[2].callbacks.click()

		assert.same({ "Human", "AI", "Agent", "AI", "AI", "AI" }, SeatTexts())
		assert.equal("taken", players[2].status)
		assert.is_true(players[2].SENTIENT_SYSTEMS_AGENT)
		assert.is_false(players[2].SENTIENT_SYSTEMS_HUMAN)
		assert.equal("computer", players[1].status)
	end)

	it("moves the mark when you change your pick", function()
		rows[3].Player.entries[2].callbacks.click()
		rows[3].Player.entries[1].callbacks.click()

		assert.equal("Human", SeatTexts()[3])
		assert.is_true(players[2].SENTIENT_SYSTEMS_HUMAN)
		assert.is_false(players[2].SENTIENT_SYSTEMS_AGENT)

		rows[3].Player.entries[3].callbacks.click()

		assert.equal("AI", SeatTexts()[3])
		assert.equal("computer", players[2].status)
		assert.is_false(players[2].SENTIENT_SYSTEMS_HUMAN)
	end)
end)

describe("starting a game", function()
	local function ClickStart()
		env.Controls.StartButton.callbacks.click()
	end

	before_each(function()
		onShow()
		calls = {}
	end)

	it("hosts the game as the lobby set it up, and keeps the lobby open", function()
		rows[2].Player.entries[2].callbacks.click()
		ClickStart()

		assert.same({ { "HostGame", "steam" } }, calls)
		assert.equal("taken", players[1].status)
		assert.same({}, closed)
	end)

	it("launches once, when the game is configured", function()
		ClickStart()
		assert.equal(0, CountCalls("LaunchGame"))

		events.configured({ Success = true })
		events.configured({ Success = true })

		assert.equal(1, CountCalls("LaunchGame"))
	end)

	it("launches after the joining screen hid the lobby", function()
		ClickStart()
		onHide()
		events.configured({ Success = true })

		assert.equal(1, CountCalls("LaunchGame"))
	end)

	it("doesn't launch when the configuration failed", function()
		ClickStart()
		events.configured({ Success = false })

		assert.equal(0, CountCalls("LaunchGame"))
	end)

	it("doesn't launch after the session ended", function()
		ClickStart()
		inSession = false
		events.configured({ Success = true })

		assert.equal(0, CountCalls("LaunchGame"))
	end)

	it("hosts only once for a double click", function()
		ClickStart()
		ClickStart()

		assert.equal(1, CountCalls("HostGame"))
	end)

	it("doesn't launch a game that the lobby didn't start", function()
		inSession = true
		events.configured({ Success = true })

		assert.same({}, calls)
	end)

	it("doesn't launch another game after a refused host, and can start again", function()
		refused = true
		ClickStart()
		inSession = true
		events.configured({ Success = true })
		assert.equal(0, CountCalls("LaunchGame"))

		refused = false
		inSession = false
		ClickStart()
		events.configured({ Success = true })

		assert.equal(1, CountCalls("LaunchGame"))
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
		events.disconnected()
		assert.is_true(start.disabled)

		online = true
		events.connected()
		assert.is_false(start.disabled)
		assert.is_nil(start.tooltip)
	end)

	it("stops listening to the game when the front end closes", function()
		shutdown()

		assert.same({}, events)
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
