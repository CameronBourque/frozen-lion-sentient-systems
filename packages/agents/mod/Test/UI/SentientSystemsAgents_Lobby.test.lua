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
local playerCount
local hiddenCount
local sizes
local setupError
local settings
local popup
local luaEvents
local released
local leaderRows
local difficultyMenus
local playerErrors
local tooltip
local screenWidth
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
		LocalizeAndSetText = function(self, text, amount)
			self.text = amount and text .. " " .. amount or text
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

-- The screens of the front end share these, so every handler gets each one.
local function LuaEvents()
	return setmetatable({}, {
		__index = function(_, name)
			local handlers = luaEvents[name] or {}
			luaEvents[name] = handlers

			return setmetatable({
				Add = function(handler)
					handlers[#handlers + 1] = handler
				end,
				Remove = function(handler)
					for i, known in ipairs(handlers) do
						if known == handler then
							table.remove(handlers, i)

							return
						end
					end

					error("no such handler of " .. name)
				end,
			}, {
				__call = function(_, ...)
					for _, handler in ipairs(handlers) do
						handler(...)
					end
				end,
			})
		end,
	})
end

local function Popup()
	return {
		ShowOkCancelDialog = function(self, text, confirm)
			self.text = text
			self.confirm = confirm
		end,
		IsOpen = function(self)
			return self.text ~= nil
		end,
		Close = function(self)
			self.text = nil
		end,
	}
end

local function AddCall(name)
	return function(...)
		calls[#calls + 1] = { name, ... }
	end
end

-- The main menu entry hosts the game when the lobby asks.
local function AddMenuEntry()
	luaEvents.SentientSystemsAgents_HostGame = {
		function()
			calls[#calls + 1] = { "HostGame" }
			inSession = not refused
		end,
	}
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
	playerCount = 6

	for id = 0, 11 do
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
		GetLeaderRandomPoolID = function()
			return players[id].pool or 0
		end,
		GetNickName = function()
			return players[id].NICK_NAME or ""
		end,
	}
end

local function Label()
	return {
		SetToolTipString = function(self, text)
			self.tooltip = text
		end,
		SetText = function(self, text)
			self.text = text
		end,
		SetHide = function(self, hidden)
			self.hidden = hidden
		end,
	}
end

-- A control with a width, whose content the lobby can measure again.
local function Panel()
	return {
		SetSizeX = function(self, width)
			self.width = width
		end,
		SetWrapWidth = function(self, width)
			self.wrapWidth = width
		end,
		CalculateSize = function(self)
			self.calculated = true
		end,
		CalculateInternalSize = function(self)
			self.calculated = true
		end,
	}
end

local function AddGameSetup()
	env.GameModeTypes = { INTERNET = "internet" }
	env.SlotStatus = { SS_TAKEN = "taken", SS_COMPUTER = "computer" }
	env.GameConfiguration = {
		SetToDefaults = function(newMode)
			calls[#calls + 1] = { "SetToDefaults", newMode }
			ResetConfiguration(newMode)
		end,
		SetValue = AddCall("SetValue"),
		IsInternetMultiplayer = function()
			return mode == "internet"
		end,
		GetParticipatingPlayerCount = function()
			return playerCount
		end,
		GetHiddenPlayerCount = function()
			return hiddenCount
		end,
		-- The game closes the other slots and clears them, but not a taken one.
		SetParticipatingPlayerCount = function(count)
			playerCount = count

			for id = count, 11 do
				if players[id].status == "taken" then
					playerCount = playerCount + 1
				else
					players[id] = { status = "closed" }
				end
			end
		end,
	}
	env.Locale = {
		Lookup = function(key)
			return "text of " .. key
		end,
	}
	env.PlayerConfigurations = {}

	for id = 0, 11 do
		env.PlayerConfigurations[id] = PlayerConfiguration(id)
	end

	for _, name in ipairs({ "ReleasePlayerParameters", "HideGameSetup" }) do
		env[name] = AddCall(name)
	end

	function env.GetGameParametersError()
		return setupError
	end

	function env.CachedQuery(sql, domain, size)
		assert.truthy(sql:find("FROM MapSizes", 1, true))

		return sizes and { sizes[domain .. " " .. size] }
	end

	function env.GameParameters_UI_CreateParameter(setup, parameter)
		calls[#calls + 1] = { "CreateParameter", setup, parameter.ParameterId }
	end

	function env.GetRelevantParameters(_, parameter)
		return parameter.ParameterId ~= "HOTSEAT_ONLY"
	end

	env.LeaderRandomPoolTypes = { LEADER_RANDOM_POOL_1 = 1, LEADER_RANDOM_POOL_2 = 2 }
	env.SetupParameters = {}
	env.InstanceManager = {
		new = function(_, instance, top, parent)
			return { instance, top, parent }
		end,
	}

	function env.GetPlayerParameterError(id)
		return playerErrors[id]
	end

	function env.RebuildPlayerParameters(headless)
		calls[#calls + 1] = { "RebuildPlayerParameters", headless }
		leaderRows = {}
		difficultyMenus = {}
	end

	function env.SetupHandicapPulldown(id, menu)
		difficultyMenus[id] = menu
	end

	function env.SetupLeaderPulldown(id, row, name, _, _, _, _, controls)
		assert.equal("PlayerPullDown", name)
		assert.equal(tooltip, controls)

		leaderRows[id] = row
	end

	env.g_ParameterFactories = {}
	env.g_SortingMap = {}
	env.g_GameParameters = {
		Controls = {},
		Parameters = settings,
		SetParameterValue = function(_, parameter, value)
			parameter.Value = value
		end,
	}
	env.g_ButtonParameterManager = {
		GetInstance = function()
			return {
				Button = Button(),
				StringName = Label(),
				ButtonRoot = {
					ChangeParent = function(self, parent)
						self.parent = parent
					end,
					SetHide = function(self, hidden)
						self.hidden = hidden
					end,
				},
			}
		end,
		ReleaseInstance = function(_, row)
			released[#released + 1] = row
		end,
	}

	function env.GetControlStack(group)
		return group == "MapOptions" and "map stack" or nil
	end

	-- The game's own stops at 8 players in a hosted game.
	function env.MapSize_ValueChanged()
		playerCount = 8
	end

	function env.GameSetup_RefreshParameters()
		calls[#calls + 1] = { "GameSetup_RefreshParameters" }
		env.UI_PostRefreshParameters()
	end
end

-- The game's setup scripts do this when you pick a map size.
local function PickMapSize(size)
	env.MapSize_ValueChanged({ Value = { Domain = "StandardMapSizes", Value = size } })
	env.GameSetup_RefreshParameters()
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
		SetDisabled = function(self, disabled)
			self.disabled = disabled
		end,
	}
end

local function TextBox()
	local box = Label()

	function box.GetText(self)
		return self.text
	end

	function box.RegisterCommitCallback(self, callback)
		self.commit = callback
	end

	function box.RegisterStringChangedCallback(self, callback)
		self.type = function(text)
			self.text = text
			callback(self)
		end
	end

	return box
end

local function SeatTexts()
	local texts = {}

	for _, row in ipairs(rows) do
		if not row.Top.hidden then
			texts[#texts + 1] = row.Player:GetButton().text
		end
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

local function PressEscape()
	Press("down", "escape")

	return Press("up", "escape")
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
	hiddenCount = 0
	setupError = nil
	settings = {}
	popup = Popup()
	luaEvents = {}
	released = {}
	leaderRows = {}
	difficultyMenus = {}
	playerErrors = {}
	tooltip = nil
	screenWidth = 2560
	env.LuaEvents = LuaEvents()
	env.PopupDialog = {
		new = function()
			return popup
		end,
	}
	sizes = {
		["StandardMapSizes MAPSIZE_DUEL"] = { DefaultPlayers = 2 },
		["StandardMapSizes MAPSIZE_HUGE"] = { DefaultPlayers = 12 },
	}
	env.Mouse = { eLClick = "click" }
	env.KeyEvents = { KeyUp = "up", KeyDown = "down" }
	env.Keys = { VK_ESCAPE = "escape", VK_RETURN = "return" }
	env.UIManager = {
		DequeuePopup = function(_, screen)
			closed[#closed + 1] = screen
		end,
		GetScreenSizeVal = function()
			return screenWidth, 1440
		end,
	}
	env.Network = {
		IsInternetLobbyServiceAvailable = function()
			return online
		end,
		IsInSession = function()
			return inSession
		end,
		BroadcastGameConfig = AddCall("BroadcastGameConfig"),
	}
	env.SystemUpdateUI = { ScreenResize = "resize" }
	env.Events = {
		SystemUpdateUI = Event("system update"),
		SteamServersConnected = Event("connected"),
		SteamServersDisconnected = Event("disconnected"),
	}
	AddGameSetup()
	ResetConfiguration("single player")
	env.Controls = {
		BackButton = Button(),
		LoadButton = Button(),
		StartButton = Button(),
		GameKind = Label(),
		SentientSystemsAgents_LoadGameMenu = "load screen",
		SeatStack = {
			CalculateSize = function(self)
				self.calculated = true
			end,
		},
		TooltipContainer = {},
		CityStatePicker = Label(),
		LeaderPicker = Label(),
		MultiSelectWindow = Label(),
		Window = Panel(),
		SeatPanel = Panel(),
		SettingsPanel = Panel(),
		SettingsColumn1 = Panel(),
		SettingsColumn2 = Panel(),
		ParametersStack = Panel(),
		ParametersScrollPanel = Panel(),
		SeatScrollPanel = {
			GetSizeX = function()
				return env.Controls.SeatPanel.width - 8
			end,
			CalculateInternalSize = function(self)
				self.calculated = true
			end,
		},
	}
	env.ContextPtr = {
		BuildInstanceForControl = function(_, name, row, parent)
			if name == "CivToolTip" then
				assert.equal(env.Controls.TooltipContainer, parent)

				row.InfoStack = "info stack"
				tooltip = row

				return
			end

			assert.equal("Seat", name)
			assert.equal(env.Controls.SeatStack, parent)

			row.Top = Label()
			row.Top.SetSizeX = function(self, width)
				self.width = width
			end
			row.Number = Label()
			row.Player = PullDown()
			row.NameBox = {
				SetAlpha = function(self, alpha)
					self.alpha = alpha
				end,
			}
			row.NameHint = Label()
			row.Name = TextBox()
			row.Difficulty = PullDown()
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
	it("starts as a private hosted game, with the game's defaults for the rest", function()
		assert.same({}, calls)

		onShow()

		assert.same({
			{ "SetToDefaults", "internet" },
			{ "SetValue", "RULESET" },
			{ "SetValue", "PRIVATE_GAME", true },
			{ "RebuildPlayerParameters" },
			{ "GameSetup_RefreshParameters" },
		}, calls)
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
		calls = {}
		onShow()

		assert.equal(0, CountCalls("SetToDefaults"))
		assert.equal(1, CountCalls("GameSetup_RefreshParameters"))
		assert.same({ "Human", "Agent", "AI", "AI", "AI", "AI" }, SeatTexts())
	end)

	it("isn't touched when the lobby shows again during a launch", function()
		AddMenuEntry()
		onShow()
		env.Controls.StartButton.callbacks.click()
		calls = {}
		onShow()

		assert.same({}, calls)
	end)
end)

describe("the lobby's width", function()
	local function Resize(width)
		screenWidth = width
		events["system update"]("resize")
	end

	local function Widths()
		return { env.Controls.Window.width, env.Controls.SeatPanel.width, env.Controls.SettingsPanel.width }
	end

	it("is 78% of the screen, with two columns of settings", function()
		assert.same({ 1996, 1088, 880 }, Widths())
		assert.equal(870, env.Controls.ParametersStack.wrapWidth)
	end)

	it("has one column of settings when two don't fit", function()
		Resize(1920)

		assert.same({ 1497, 1019, 450 }, Widths())
		assert.equal(440, env.Controls.ParametersStack.wrapWidth)
	end)

	it("keeps room for a seat's dropdowns on a small screen", function()
		Resize(1366)

		assert.same({ 1248, 770, 450 }, Widths())
	end)

	it("is never wider than the screen", function()
		Resize(1024)

		assert.equal(1024, env.Controls.Window.width)
	end)

	it("follows the screen, and so do the seats", function()
		onShow()

		assert.equal(1064, rows[6].Top.width)

		Resize(1920)

		assert.equal(995, rows[1].Top.width)
		assert.equal(995, rows[6].Top.width)
	end)

	it("stays the same after any other system update", function()
		screenWidth = 1920
		events["system update"]("another update")

		assert.equal(1996, env.Controls.Window.width)
	end)

	it("measures the settings again after each change to one", function()
		env.Controls.SettingsColumn1.calculated = nil
		env.Controls.SettingsColumn2.calculated = nil
		env.Controls.ParametersStack.calculated = nil
		env.Controls.ParametersScrollPanel.calculated = nil
		onShow()

		assert.is_true(env.Controls.SettingsColumn1.calculated)
		assert.is_true(env.Controls.SettingsColumn2.calculated)
		assert.is_true(env.Controls.ParametersStack.calculated)
		assert.is_true(env.Controls.ParametersScrollPanel.calculated)
	end)
end)

describe("the lobby's settings", function()
	local function CreatedFor(id)
		calls = {}
		env.GameParameters_UI_CreateParameter("setup", { ParameterId = id })

		return calls
	end

	it("shows a setting as the game's own screen does, one from another mod too", function()
		assert.same({ { "CreateParameter", "setup", "GameSpeeds" } }, CreatedFor("GameSpeeds"))
		assert.same({ { "CreateParameter", "setup", "ANOTHER_MOD_SETTING" } }, CreatedFor("ANOTHER_MOD_SETTING"))
	end)

	it("leaves out the settings that the mod decides", function()
		assert.same({}, CreatedFor("PrivateGame"))
		assert.same({}, CreatedFor("TurnPhaseType"))
	end)

	it("leaves out the settings that only an online game needs", function()
		assert.same({}, CreatedFor("GameName"))
		assert.same({}, CreatedFor("KickVote"))
	end)
end)

describe("the turn style", function()
	local STYLES = { { Value = "TURNMODE_SIMULTANEOUS" }, { Value = "TURNMODE_DYNAMIC" }, { Value = "TURNMODE_SEQUENTIAL" } }

	-- The game keeps its own filter under this name.
	local function Choices(id)
		local setup = {
			Default_Parameter_FilterValues = function(_, parameter, values)
				return { filtered = parameter.ParameterId, unpack(values) }
			end,
		}

		return env.GameParameters_FilterValues(setup, { ParameterId = id }, STYLES)
	end

	local function StyleValues()
		local values = {}

		for i, style in ipairs(Choices("SentientSystemsTurnStyle")) do
			values[i] = style.Value
		end

		return values
	end

	before_each(function()
		onShow()
	end)

	it("is a setting of the game, which no player has", function()
		local parameter = { ParameterId = "SentientSystemsTurnStyle" }

		assert.is_true(env.GetRelevantParameters({}, parameter))
		assert.is_false(env.GetRelevantParameters({ PlayerId = 0 }, parameter))
	end)

	it("leaves the game's rule for the other settings", function()
		assert.is_true(env.GetRelevantParameters({}, { ParameterId = "GameSpeeds" }))
		assert.is_false(env.GetRelevantParameters({}, { ParameterId = "HOTSEAT_ONLY" }))
	end)

	it("offers every style to one person beside agents", function()
		rows[2].Player.entries[2].callbacks.click()

		assert.same({ "TURNMODE_SIMULTANEOUS", "TURNMODE_DYNAMIC", "TURNMODE_SEQUENTIAL" }, StyleValues())
	end)

	it("offers only one at a time to several people, until one leaves", function()
		rows[3].Player.entries[1].callbacks.click()
		assert.same({ "TURNMODE_SEQUENTIAL" }, StyleValues())

		rows[3].Player.entries[3].callbacks.click()
		assert.equal(3, #StyleValues())
	end)

	it("doesn't count a person whose seat a smaller map removed", function()
		rows[6].Player.entries[1].callbacks.click()
		PickMapSize("MAPSIZE_DUEL")

		assert.equal(3, #StyleValues())
	end)

	it("leaves the choices of the other settings to the game", function()
		rows[3].Player.entries[1].callbacks.click()

		assert.equal("GameSpeeds", Choices("GameSpeeds").filtered)
		assert.equal(3, #Choices("GameSpeeds"))
	end)

	it("follows each change of a seat's player", function()
		calls = {}
		rows[3].Player.entries[1].callbacks.click()

		assert.equal(1, CountCalls("GameSetup_RefreshParameters"))
	end)
end)

describe("a setting that holds a list", function()
	local control

	local function Choices(...)
		local choices = {}

		for i, value in ipairs({ ... }) do
			choices[i] = { Value = value }
		end

		return choices
	end

	local function AddList(id, values, hint)
		settings[id] = {
			ParameterId = id,
			GroupId = "MapOptions",
			Name = "name of " .. id,
			Description = "about " .. id,
			Array = true,
			UxHint = hint,
			Values = values,
			AllValues = values,
		}
		env.GameParameters_UI_CreateParameter(env.g_GameParameters, settings[id])
		control = env.g_GameParameters.Controls[id]
	end

	local function TextFor(value)
		settings.LIST.Value = value
		control.UpdateValue(value, settings.LIST)

		return control.Control.Button.text
	end

	it("is a button with the setting's name, among the settings of its group", function()
		AddList("LIST", Choices("A", "B"))

		local row = control.Control

		assert.equal("name of LIST", row.StringName.text)
		assert.equal("about LIST", row.Button.tooltip)
		assert.equal("map stack", row.ButtonRoot.parent)
		assert.equal(settings.LIST, env.g_SortingMap[tostring(row.ButtonRoot)])
		assert.same({}, calls)
	end)

	it("says how much of the list you picked", function()
		AddList("LIST", Choices("A", "B", "C"))

		assert.equal("LOC_SELECTION_NOTHING", TextFor(nil))
		assert.equal("LOC_SELECTION_CUSTOM 2", TextFor(Choices("A", "B")))
		assert.equal("LOC_SELECTION_EVERYTHING", TextFor(Choices("A", "B", "C")))
	end)

	it("counts what stays when the setting holds what you leave out", function()
		AddList("LIST", Choices("A", "B", "C"), "InvertSelection")

		assert.equal("LOC_SELECTION_EVERYTHING", TextFor(nil))
		assert.equal("LOC_SELECTION_CUSTOM 2", TextFor(Choices("A")))
		assert.equal("LOC_SELECTION_NOTHING", TextFor(Choices("A", "B", "C")))
	end)

	it("doesn't count the random leaders, which a pool can't hold", function()
		AddList("LIST", Choices("RANDOM", "RANDOM_POOL1", "RANDOM_POOL2", "A", "B"), "InvertSelection")

		assert.equal("LOC_SELECTION_CUSTOM 1", TextFor(Choices("A")))
	end)

	it("follows the setup scripts", function()
		AddList("LIST", Choices("A", "B"))
		control.SetEnabled(true, settings.LIST)
		control.SetVisible(true)

		assert.is_false(control.Control.Button.disabled)
		assert.is_false(control.Control.ButtonRoot.hidden)

		control.SetEnabled(false, settings.LIST)
		control.SetVisible(false)

		assert.is_true(control.Control.Button.disabled)
		assert.is_true(control.Control.ButtonRoot.hidden)

		settings.LIST.Values = Choices("A")
		control.SetEnabled(true, settings.LIST)
		assert.is_true(control.Control.Button.disabled)

		control.Destroy()
		assert.same({ control.Control }, released)
	end)

	for id, window in pairs({
		CityStates = "CityStatePicker",
		LeaderPool1 = "LeaderPicker",
		LeaderPool2 = "LeaderPicker",
		NaturalWonders = "MultiSelectWindow",
		ANOTHER_MOD_LIST = "MultiSelectWindow",
	}) do
		it("opens the game's " .. window .. " for " .. id, function()
			local opened

			env.LuaEvents[window .. "_Initialize"].Add(function(...)
				opened = { ... }
			end)
			AddList(id, Choices("A", "B"))
			control.Control.Button.callbacks.click()

			assert.equal(settings[id], opened[1])
			assert.equal(env.g_GameParameters, opened[2])
			assert.is_false(env.Controls[window].hidden)
		end)

		it("takes your picks from the game's " .. window .. " for " .. id, function()
			AddList(id, Choices("A", "B", "C"))
			env.LuaEvents[window .. "_SetParameterValues"](id, { "C", "A", "GONE" })

			assert.same(Choices("A", "C"), settings[id].Value)
			assert.same({ { "BroadcastGameConfig" } }, calls)
		end)
	end

	it("puts the city-state count back when you leave the picker", function()
		settings.CityStateCount = { Value = 12 }
		env.LuaEvents.CityStatePicker_SetParameterValue("CityStateCount", 9)

		assert.equal(9, settings.CityStateCount.Value)
	end)

	it("ignores the picks of the game's own screens while the lobby is closed", function()
		env.g_GameParameters = nil
		env.LuaEvents.LeaderPicker_SetParameterValues("LeaderPool1", { "A" })
		env.LuaEvents.CityStatePicker_SetParameterValue("CityStateCount", 9)

		assert.same({}, calls)
	end)

	it("isn't shown when its group has no place on the screen", function()
		settings.LIST = { ParameterId = "LIST", GroupId = "UNKNOWN", Array = true }
		env.GameParameters_UI_CreateParameter(env.g_GameParameters, settings.LIST)

		assert.is_nil(env.g_GameParameters.Controls.LIST)
	end)

	it("keeps a control of its own when another mod gives it one", function()
		env.g_ParameterFactories.LIST = function() end
		AddList("LIST", Choices("A"))

		assert.same({ { "CreateParameter", env.g_GameParameters, "LIST" } }, calls)
	end)
end)

describe("a map size", function()
	before_each(function()
		onShow()
	end)

	it("gives the lobby its default number of seats, past the game's 8", function()
		PickMapSize("MAPSIZE_HUGE")

		assert.equal(12, playerCount)
		assert.equal(12, #SeatTexts())
		assert.equal("AI", SeatTexts()[12])
		assert.equal("computer", players[11].status)
		assert.is_false(players[11].SENTIENT_SYSTEMS_AGENT)
	end)

	it("rebuilds the players' own settings for the new seats", function()
		calls = {}
		PickMapSize("MAPSIZE_HUGE")

		assert.same({ "RebuildPlayerParameters" }, calls[1])
	end)

	it("hides the seats that a smaller map has no room for", function()
		PickMapSize("MAPSIZE_DUEL")

		assert.same({ "Human", "AI" }, SeatTexts())
		assert.is_true(rows[3].Top.hidden)
	end)

	it("closes the seats of the people and agents that a smaller map has no room for", function()
		rows[5].Player.entries[1].callbacks.click()
		rows[6].Player.entries[2].callbacks.click()
		PickMapSize("MAPSIZE_DUEL")

		assert.equal(2, playerCount)
		assert.same({ "Human", "AI" }, SeatTexts())
		assert.equal("closed", players[4].status)
		assert.equal("closed", players[5].status)
	end)

	it("keeps the picks of the seats that stay, and starts the others over as AI", function()
		rows[2].Player.entries[2].callbacks.click()
		rows[6].Player.entries[2].callbacks.click()
		PickMapSize("MAPSIZE_DUEL")
		PickMapSize("MAPSIZE_HUGE")

		assert.equal("Agent", SeatTexts()[2])
		assert.equal("taken", players[1].status)
		assert.equal("AI", SeatTexts()[6])
		assert.equal("computer", players[5].status)
		assert.equal(12, #rows)
	end)

	it("keeps the game's hidden players, with no seats for them", function()
		hiddenCount = 1
		PickMapSize("MAPSIZE_HUGE")

		assert.equal(13, playerCount)
		assert.equal(12, #SeatTexts())
	end)

	it("keeps the game's own number of seats when it isn't in the setup database", function()
		PickMapSize("ANOTHER_MOD_SIZE")
		assert.equal(8, #SeatTexts())

		sizes = nil
		PickMapSize("MAPSIZE_HUGE")
		assert.equal(8, #SeatTexts())
	end)
end)

describe("the leaders", function()
	before_each(function()
		onShow()
	end)

	it("have the game's dropdown in each seat", function()
		for seat = 1, 6 do
			assert.equal(rows[seat], leaderRows[seat - 1])
		end

		assert.is_nil(leaderRows[6])
	end)

	it("get new dropdowns for the seats of a new map size", function()
		PickMapSize("MAPSIZE_HUGE")

		assert.equal(rows[1], leaderRows[0])
		assert.equal(rows[12], leaderRows[11])

		PickMapSize("MAPSIZE_DUEL")

		assert.equal(rows[2], leaderRows[1])
		assert.is_nil(leaderRows[2])
	end)

	it("can change in every seat, since no one has joined yet", function()
		assert.is_true(env.CheckExternalEnabled(1, true))
		assert.is_false(env.CheckExternalEnabled(1, false))
		assert.is_true(env.SetupParameters.Config_CanWriteParameter())
	end)

	it("can't change once the game is hosted", function()
		inSession = true

		assert.is_false(env.SetupParameters.Config_CanWriteParameter())
	end)

	it("share one tooltip, with the parts that the game fills", function()
		assert.same({ "IconInfoInstance", "Top", "info stack" }, tooltip.UniqueIconIM)
		assert.same({ "IconInstance", "Top", "info stack" }, tooltip.HeaderIconIM)
		assert.same({ "CivIconInstance", "Top", "info stack" }, tooltip.CivHeaderIconIM)
		assert.same({ "HeaderInstance", "Top", "info stack" }, tooltip.HeaderIM)
	end)
end)

describe("the difficulty", function()
	before_each(function()
		onShow()
	end)

	it("has the game's dropdown in each seat, yours too", function()
		for seat = 1, 6 do
			assert.equal(rows[seat].Difficulty, difficultyMenus[seat - 1])
		end

		assert.is_nil(difficultyMenus[6])
	end)

	it("gets new dropdowns for the seats of a new map size", function()
		PickMapSize("MAPSIZE_HUGE")

		assert.equal(rows[1].Difficulty, difficultyMenus[0])
		assert.equal(rows[12].Difficulty, difficultyMenus[11])
	end)

	it("stays when the seat's player changes", function()
		players[1].HANDICAP_TYPE_ID = "deity"
		rows[2].Player.entries[2].callbacks.click()

		assert.equal("deity", players[1].HANDICAP_TYPE_ID)
	end)
end)

describe("the lobby's seats", function()
	before_each(function()
		onShow()
	end)

	it("has a numbered row for each player of a default game", function()
		assert.equal(6, #rows)
		assert.equal(1, rows[1].Number.text)
		assert.equal(6, rows[6].Number.text)
		assert.is_true(env.Controls.SeatStack.calculated)
		assert.is_true(env.Controls.SeatScrollPanel.calculated)
	end)

	it("keeps the first seat yours", function()
		assert.equal("Human", rows[1].Player:GetButton().text)
		assert.is_true(rows[1].Player.disabled)
		assert.equal("taken", players[0].status)
		assert.is_true(players[0].SENTIENT_SYSTEMS_HUMAN)
		assert.is_false(players[0].SENTIENT_SYSTEMS_AGENT)
	end)

	it("starts every other seat as an AI", function()
		for i = 2, 6 do
			assert.is_false(rows[i].Player.disabled)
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

describe("the players' names", function()
	local HUMAN, AGENT, AI = 1, 2, 3

	local function Pick(seat, choice)
		rows[seat].Player.entries[choice].callbacks.click()
	end

	-- The names that the boxes show, by seat, with none for an empty one.
	local function Names()
		local names = {}

		for seat, row in ipairs(rows) do
			if not row.Name.hidden and row.Name.text ~= "" then
				assert.equal(players[seat - 1].NICK_NAME, row.Name.text)
				assert.is_true(row.NameHint.hidden)

				names[seat] = row.Name.text
			end
		end

		return names
	end

	local function Hint(seat)
		local row = rows[seat]

		return { row.NameHint.text, hidden = row.NameHint.hidden, locked = row.Name.hidden, alpha = row.NameBox.alpha }
	end

	before_each(function()
		onShow()
	end)

	it("start as a default for each other person", function()
		Pick(3, HUMAN)
		Pick(4, AGENT)

		assert.same({ [3] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 2" }, Names())
		assert.equal(1, rows[3].NameBox.alpha)
	end)

	it("have a locked box for you and for an AI, which names neither", function()
		-- A game that you come back from can leave your name.
		players[0].NICK_NAME = "Ada"
		Pick(3, AI)

		assert.same({ "You", hidden = false, locked = true, alpha = 0.7 }, Hint(1))
		assert.same({ "text of LOC_SLOTLABEL_COMPUTER", hidden = false, locked = true, alpha = 0.7 }, Hint(3))
		assert.is_nil(players[2].NICK_NAME)
	end)

	it("say that an agent with none gets its leader's", function()
		Pick(2, AGENT)

		assert.same({ "Leader's name", hidden = false, locked = false, alpha = 1 }, Hint(2))
		assert.is_nil(players[1].NICK_NAME)
	end)

	it("keep the one you type for an agent, through a change to another seat", function()
		Pick(2, AGENT)
		rows[2].Name.commit("Ada")
		Pick(3, AGENT)

		assert.same({ [2] = "Ada" }, Names())

		rows[2].Name.commit("  ")

		assert.is_false(Hint(2).hidden)
		assert.is_nil(players[1].NICK_NAME)
	end)

	it("hide the hint while you type", function()
		Pick(2, AGENT)
		rows[2].Name.type("A")

		assert.is_true(Hint(2).hidden)

		rows[2].Name.type("")

		assert.is_false(Hint(2).hidden)
	end)

	it("leave your seat to the game, which names it at the host", function()
		assert.is_nil(players[0].NICK_NAME)
	end)

	it("are numbered again when a seat changes", function()
		Pick(3, HUMAN)
		Pick(5, HUMAN)
		Pick(2, HUMAN)

		assert.same({
			[2] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 2",
			[3] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 3",
			[5] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 4",
		}, Names())

		Pick(3, AI)

		assert.same({
			[2] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 2",
			[5] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 3",
		}, Names())
	end)

	it("keep the name you type, and number the others without it", function()
		Pick(2, HUMAN)
		Pick(3, HUMAN)
		rows[2].Name.commit("Ada")

		assert.same({ [2] = "Ada", [3] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 2" }, Names())
	end)

	it("go back to the default when you clear them", function()
		Pick(2, HUMAN)

		for _, blank in ipairs({ "", "  " }) do
			rows[2].Name.commit("Ada")
			rows[2].Name.commit(blank)

			assert.same({ [2] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME 2" }, Names())
		end
	end)

	it("keep a name that only starts like a default", function()
		Pick(2, HUMAN)
		rows[2].Name.commit("text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME Two")

		assert.same({ [2] = "text of LOC_HOTSEAT_DEFAULT_PLAYER_NAME Two" }, Names())
	end)

	it("go when the seat's player changes, and stay when you pick the same one", function()
		for _, choice in ipairs({ { HUMAN, AGENT }, { HUMAN, AI }, { AGENT, AI } }) do
			Pick(2, choice[1])
			rows[2].Name.commit("Ada")
			Pick(2, choice[1])

			assert.same({ [2] = "Ada" }, Names())

			Pick(2, choice[2])

			assert.is_nil(players[1].NICK_NAME)
		end
	end)
end)

describe("starting a game", function()
	local function ClickStart()
		env.Controls.StartButton.callbacks.click()
	end

	before_each(function()
		AddMenuEntry()
		onShow()
		calls = {}
	end)

	it("hosts the game as the lobby set it up, and keeps the lobby open", function()
		rows[2].Player.entries[2].callbacks.click()
		calls = {}
		ClickStart()

		assert.same({ { "HostGame" } }, calls)
		assert.equal("taken", players[1].status)
		assert.same({}, closed)
	end)

	describe("with fewer city-states than the game has room for", function()
		before_each(function()
			settings.CityStates = { AllValues = { 1, 2, 3 }, Value = { 1 } }
			settings.CityStateCount = { Value = 3 }
		end)

		it("asks first, as the game's own screen does", function()
			ClickStart()

			assert.equal("text of LOC_CITY_STATE_PICKER_TOO_FEW_WARNING", popup.text)
			assert.same({}, calls)

			popup.confirm()

			assert.same({ { "HostGame" } }, calls)
		end)

		it("goes back to the lobby with Esc", function()
			ClickStart()

			assert.is_true(PressEscape())
			assert.is_false(popup:IsOpen())
			assert.same({}, closed)
			assert.same({}, calls)
		end)
	end)

	describe("with a leader pool", function()
		local WARNING = "text of LOC_LEADER_POOL_TOO_FEW_WARNING"

		before_each(function()
			local leaders = { { Value = "RANDOM" }, { Value = "A" }, { Value = "B" }, { Value = "C" } }

			settings.LeaderPool2 = { AllValues = leaders, Value = { { Value = "C" } } }
			players[1].pool = 2
			players[2].pool = 2
		end)

		it("starts when the pool has a leader for each of its seats", function()
			ClickStart()

			assert.is_nil(popup.text)
			assert.equal(1, CountCalls("HostGame"))
		end)

		it("asks first when more seats use the pool", function()
			players[3].pool = 2
			ClickStart()

			assert.equal(WARNING, popup.text)
			assert.same({}, calls)

			popup.confirm()

			assert.same({ { "HostGame" } }, calls)
		end)

		it("counts every leader when you left none out", function()
			settings.LeaderPool2.Value = nil
			players[3].pool = 2
			ClickStart()

			assert.is_nil(popup.text)
		end)

		it("asks about the city-states, and then the pool", function()
			settings.CityStates = { AllValues = {} }
			settings.CityStateCount = { Value = 3 }
			players[3].pool = 2
			ClickStart()

			assert.equal("text of LOC_CITY_STATE_PICKER_TOO_FEW_WARNING", popup.text)

			popup.confirm()

			assert.equal(WARNING, popup.text)
			assert.same({}, calls)
		end)
	end)

	it("doesn't ask when there are enough city-states", function()
		settings.CityStates = { AllValues = { 1, 2, 3 } }
		settings.CityStateCount = { Value = 3 }
		ClickStart()

		assert.is_nil(popup.text)
		assert.equal(1, CountCalls("HostGame"))
	end)

	it("hosts only once for a double click", function()
		ClickStart()
		ClickStart()

		assert.equal(1, CountCalls("HostGame"))
	end)

	it("can start again after a refused host", function()
		refused = true
		ClickStart()
		ClickStart()

		assert.equal(2, CountCalls("HostGame"))
	end)
end)

describe("loading a game", function()
	before_each(function()
		env.UIManager.QueuePopup = function(_, screen, priority)
			calls[#calls + 1] = { "QueuePopup", screen, priority }
		end
		env.PopupPriority = { Current = "current" }
		onShow()
		calls = {}
	end)

	it("opens the load screen", function()
		env.Controls.LoadButton.callbacks.click()

		assert.same({ { "QueuePopup", "load screen", "current" } }, calls)
	end)

	it("doesn't open it while a game launches", function()
		inSession = true
		env.Controls.LoadButton.callbacks.click()

		assert.same({}, calls)
	end)

	it("stays on offline, and while a setting is wrong", function()
		online = false
		setupError = "error"
		env.GameSetup_RefreshParameters()

		assert.is_falsy(env.Controls.LoadButton.disabled)
	end)
end)

describe("the start button", function()
	local start

	before_each(function()
		start = env.Controls.StartButton
	end)

	for _, isOnline in ipairs({ true, false }) do
		it("works " .. (isOnline and "online" or "offline") .. ", with no tooltip", function()
			online = isOnline
			onShow()

			assert.is_false(start.disabled)
			assert.is_nil(start.tooltip)
		end)
	end

	it("is off while a setting is wrong, and says so", function()
		onShow()
		setupError = "error"
		env.GameSetup_RefreshParameters()

		assert.is_true(start.disabled)
		assert.equal("text of LOC_SETUP_PARAMETER_ERROR", start.tooltip)

		setupError = nil
		env.GameSetup_RefreshParameters()

		assert.is_false(start.disabled)
	end)

	it("is off while a seat's leader is wrong, and says so", function()
		onShow()
		playerErrors[5] = { Reason = "duplicate" }
		env.GameSetup_RefreshParameters()

		assert.is_true(start.disabled)
		assert.equal("text of LOC_SETUP_PLAYER_PARAMETER_ERROR", start.tooltip)
	end)

	it("stops listening to the game when the front end closes", function()
		shutdown()

		assert.same({}, events)

		for _, handlers in pairs(luaEvents) do
			assert.same({}, handlers)
		end
	end)
end)

describe("closing the lobby", function()
	it("closes with its button", function()
		env.Controls.BackButton.callbacks.click()

		assert.same({ env.ContextPtr }, closed)
	end)

	it("closes with Esc, and keeps the key from the menu", function()
		assert.is_true(PressEscape())
		assert.same({ env.ContextPtr }, closed)
	end)

	it("stays open for the Esc that leaves a text box", function()
		onShow()

		assert.is_true(Press("up", "escape"))
		assert.same({}, closed)

		PressEscape()

		assert.same({ env.ContextPtr }, closed)
	end)

	it("stays open for any other key, and for Esc going down", function()
		assert.is_false(Press("up", "return"))
		assert.is_false(Press("down", "escape"))
		assert.same({}, closed)
	end)
end)

describe("the kind of game", function()
	local kind

	before_each(function()
		kind = env.Controls.GameKind
	end)

	it("is hosted online, with no tooltip", function()
		onShow()

		assert.equal("Starts a hosted game.", kind.text)
		assert.is_nil(kind.tooltip)
	end)

	it("can be local offline, and says how to host", function()
		online = false
		onShow()

		assert.truthy(kind.text:find("starts a local one", 1, true))
		assert.truthy(kind.tooltip:find("sign in to your 2K account", 1, true))
	end)

	it("follows Steam while the lobby is open", function()
		onShow()
		online = false
		events.disconnected()
		assert.truthy(kind.text:find("starts a local one", 1, true))

		online = true
		events.connected()
		assert.equal("Starts a hosted game.", kind.text)
		assert.is_nil(kind.tooltip)
	end)
end)
