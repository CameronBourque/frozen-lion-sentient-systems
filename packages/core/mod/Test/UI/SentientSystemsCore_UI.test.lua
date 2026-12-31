local Game = require("Game")
local Helpers = require("Helpers")

local MOD_ID = "5D4B5856-E71F-492C-A434-A0938AF49451"

local env

local function Player(id, isHuman, isTurnActive, team)
	return {
		GetID = function()
			return id
		end,
		GetTeam = function()
			return team or id
		end,
		IsAlive = function()
			return true
		end,
		IsHuman = function()
			return isHuman
		end,
		IsTurnActive = function()
			return isTurnActive
		end,
	}
end

local function DeadPlayer(id)
	local player = Player(id, true, false)

	player.IsAlive = function()
		return false
	end

	return player
end

local function SetPlayers(players)
	env.Players = players
	env.PlayerManager.GetAlive = function()
		local alive = {}

		for _, player in pairs(players) do
			if player:IsAlive() then
				alive[#alive + 1] = player
			end
		end

		-- In ID order, so a test that lists several players has a fixed order.
		table.sort(alive, function(a, b)
			return a:GetID() < b:GetID()
		end)

		return alive
	end
end

-- In the order that the game loads them.
local function LoadScripts()
	Game.run(env, "Scripts/SentientSystemsCore_Gameplay.lua")
	Game.run(env, "UI/SentientSystemsCore_UI.lua")
end

local function SetAgents(playerIDs)
	env.ExposedMembers.SentientSystems.agentPlayers = playerIDs
end

local function SetSeat(playerID)
	env.Game.GetLocalPlayer = function()
		return playerID
	end
end

local function SetDoneAgent(agentID)
	env.ExposedMembers.SentientSystems.isTurnDone = function(playerID)
		return playerID == agentID
	end
end

before_each(function()
	env = Game.new()
	env.ContextPtr = {
		GetID = function()
			return "SentientSystemsCore_UI"
		end,
	}
	env.Events = Helpers.EventTable()
	env.ExposedMembers = {}
	env.LuaEvents = Helpers.EventTable()
	env.properties = {}
	env.Game = {
		GetProperty = function(_, key)
			return env.properties[key]
		end,
		SetProperty = function(_, key, value)
			env.properties[key] = value
		end,
		GetCurrentGameTurn = function()
			return 12
		end,
		GetLocalPlayer = function()
			return -1
		end,
	}
	env.isSavedGame = false
	env.GameConfiguration = {
		IsSavedGame = function()
			return env.isSavedGame
		end,
	}
	env.Modding = {
		GetActiveMods = function()
			return {}
		end,
	}
	env.PlayerManager = {}
	env.autoStart = true
	env.Automation = {
		SetAutoStartEnabled = function(enabled)
			env.autoStart = enabled
		end,
	}
	env.options = { QuickMovement = true, QuickCombat = true }
	env.UserConfiguration = {
		GetValue = function(name)
			return env.options[name]
		end,
	}
	SetPlayers({})
	LoadScripts()
	env.SentientSystems_CancelDeadMoves = function() end
	env.printed = {}
end)

describe("loading the script", function()
	it("prints CORE_LOADED with the state's name", function()
		Game.run(env, "UI/SentientSystemsCore_UI.lua")

		assert.same({ "[SENTIENTSYSTEMS] CORE_LOADED SentientSystemsCore_UI" }, env.printed)
	end)
end)

describe("the checkpoint ID", function()
	local function GetCheckpoint()
		return env.ExposedMembers.SentientSystems.getCheckpoint()
	end

	it("is new when a save loads, so the next save can't take the loaded one", function()
		env.properties.SENTIENT_SYSTEMS_CHECKPOINT = "loaded"
		LoadScripts()

		assert.is_string(GetCheckpoint())
		assert.are_not.equal("loaded", GetCheckpoint())
	end)

	it("is new once a save is done, and not at a turn's start", function()
		local first = GetCheckpoint()

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)
		assert.equal(first, GetCheckpoint())

		Helpers.Fire(env.Events, "SaveComplete", 0, 1, 0, 0)
		assert.is_string(GetCheckpoint())
		assert.are_not.equal(first, GetCheckpoint())
	end)

	it("prints an error when it can't be written, and the script still loads", function()
		env.Game.SetProperty = nil
		Game.run(env, "UI/SentientSystemsCore_UI.lua")

		assert.equal(2, #env.printed)
		assert.matches("^%[SENTIENTSYSTEMS%] ERROR StartCheckpoints ", env.printed[1])
		assert.equal("[SENTIENTSYSTEMS] CORE_LOADED SentientSystemsCore_UI", env.printed[2])
	end)
end)

describe("SentientSystems_GetVersion", function()
	it("prints and returns the version of the active core mod", function()
		env.Modding.GetActiveMods = function()
			return {
				{ Id = "4873eb62-8ccc-4574-b784-dda455e74e68", Handle = 1 },
				{ Id = MOD_ID:lower(), Handle = 2 },
			}
		end
		env.Modding.GetModProperty = function(handle, name)
			return handle == 2 and name == "Version" and "0.4.0" or nil
		end

		assert.equal("0.4.0", env.SentientSystems_GetVersion())
		assert.same({ "[SENTIENTSYSTEMS] CORE_VERSION 0.4.0" }, env.printed)
	end)

	it("prints and returns nil when the core mod isn't active", function()
		assert.is_nil(env.SentientSystems_GetVersion())
		assert.same({ "[SENTIENTSYSTEMS] CORE_VERSION nil" }, env.printed)
	end)
end)

describe("the turn event", function()
	before_each(function()
		SetAgents({ 0 })
	end)

	it("prints AGENT_TURN when an agent player's turn starts", function()
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 0 12" }, env.printed)
	end)

	it("prints nothing for an agent player that was defeated", function()
		SetPlayers({ [0] = DeadPlayer(0) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)

		assert.same({}, env.printed)
	end)

	it("prints OPTION_OFF before AGENT_TURN for each option that's off", function()
		env.options = { QuickMovement = false, QuickCombat = 0 }
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)

		assert.same({
			"[SENTIENTSYSTEMS] OPTION_OFF QuickMovement",
			"[SENTIENTSYSTEMS] OPTION_OFF QuickCombat",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12",
		}, env.printed)
	end)

	it("prints no OPTION_OFF for an option that's on as 1", function()
		env.options = { QuickMovement = 1, QuickCombat = false }
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)

		assert.same({
			"[SENTIENTSYSTEMS] OPTION_OFF QuickCombat",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12",
		}, env.printed)
	end)

	it("prints no OPTION_OFF for an option the game doesn't report", function()
		env.options = {}
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 0 12" }, env.printed)
	end)

	it("forgets the end turn request when an agent player's turn starts again", function()
		local forgot = {}

		env.SentientSystems_ForgetEndTurn = function(playerID)
			forgot[#forgot + 1] = playerID
		end
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, false)

		assert.same({ 0 }, forgot)
		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 0 12 again 1" }, env.printed)
	end)

	-- A run started again in the same turn must be able to end it.
	it("forgets the end turn request for a person too, and leaves their turn and moves alone", function()
		local calls = {}

		env.SentientSystems_ForgetEndTurn = function()
			calls[#calls + 1] = "forget"
		end
		env.SentientSystems_CancelDeadMoves = function()
			calls[#calls + 1] = "cancel"
		end
		SetAgents(nil)
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, false)

		assert.same({ "forget" }, calls)
		assert.same({}, env.printed)
	end)

	it("counts each time the turn starts again, and the resync names the same start", function()
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)
		env.SentientSystems_Resync()
		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, false)
		env.SentientSystems_Resync()
		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, false)
		env.SentientSystems_Resync()

		assert.same({
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12 again 1",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12 again 1",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12 again 2",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12 again 2",
		}, env.printed)
	end)

	it("counts each player's turn, and each game turn, on its own", function()
		local turn = 12

		env.Game.GetCurrentGameTurn = function()
			return turn
		end
		SetAgents({ 0, 1 })
		SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, false)
		env.SentientSystems_Resync()
		turn = 13
		env.SentientSystems_Resync()

		assert.same({
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12 again 1",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12 again 1",
			"[SENTIENTSYSTEMS] AGENT_TURN 1 12",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 13",
			"[SENTIENTSYSTEMS] AGENT_TURN 1 13",
		}, env.printed)
	end)

	it("prints nothing for an AI player's turn", function()
		local forgot = 0

		env.SentientSystems_ForgetEndTurn = function()
			forgot = forgot + 1
		end
		SetPlayers({ [5] = Player(5, false, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 5, true)

		assert.same({}, env.printed)
		assert.equal(0, forgot)
	end)

	it("prints nothing for a player that doesn't exist", function()
		Helpers.Fire(env.Events, "PlayerTurnActivated", 7, true)

		assert.same({}, env.printed)
	end)

	it("prints an ERROR line when the handler fails", function()
		env.Players = setmetatable({}, {
			__index = function()
				error("no players", 0)
			end,
		})

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)

		assert.same({ "[SENTIENTSYSTEMS] ERROR OnPlayerTurnActivated no players" }, env.printed)
	end)
end)

describe("the player list", function()
	local function FireTurns()
		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)
		Helpers.Fire(env.Events, "PlayerTurnActivated", 1, true)
		Helpers.Fire(env.Events, "PlayerTurnActivated", 2, true)
		Helpers.Fire(env.Events, "PlayerTurnActivated", 5, true)
	end

	before_each(function()
		SetPlayers({
			[0] = Player(0, true, true),
			[1] = Player(1, true, true),
			[2] = Player(2, true, true),
			[5] = Player(5, false, true),
		})
	end)

	it("prints AGENT_TURN for the listed players only, not for a human who isn't listed", function()
		env.ExposedMembers.SentientSystems.agentPlayers = { 1, 2 }

		FireTurns()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 1 12", "[SENTIENTSYSTEMS] AGENT_TURN 2 12" }, env.printed)
	end)

	it("resyncs the listed players only", function()
		env.ExposedMembers.SentientSystems.agentPlayers = { 1, 2 }

		env.SentientSystems_Resync()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 1 12", "[SENTIENTSYSTEMS] AGENT_TURN 2 12" }, env.printed)
	end)

	it("counts player 0 when it's listed", function()
		env.ExposedMembers.SentientSystems.agentPlayers = { 0 }

		FireTurns()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 0 12" }, env.printed)
	end)

	it("counts no player with an empty list", function()
		env.ExposedMembers.SentientSystems.agentPlayers = {}

		FireTurns()
		env.SentientSystems_Resync()

		assert.same({}, env.printed)
	end)

	it("counts no player with no list and no seat claim", function()
		FireTurns()
		env.SentientSystems_Resync()

		assert.same({}, env.printed)
	end)

	it("reads the list at each check", function()
		env.ExposedMembers.SentientSystems.agentPlayers = { 1 }
		FireTurns()
		env.ExposedMembers.SentientSystems.agentPlayers = { 2 }
		FireTurns()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 1 12", "[SENTIENTSYSTEMS] AGENT_TURN 2 12" }, env.printed)
	end)

	it("drops a list left from an earlier game when a game loads", function()
		env.ExposedMembers.SentientSystems.agentPlayers = { 0 }

		-- New event tables, as the handlers of the earlier game are gone.
		env.Events = Helpers.EventTable()
		env.LuaEvents = Helpers.EventTable()
		LoadScripts()
		env.SentientSystems_CancelDeadMoves = function() end
		env.printed = {}

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)

		assert.is_nil(env.ExposedMembers.SentientSystems.agentPlayers)
		assert.equal(env.SentientSystems_SendHeldRequest, env.ExposedMembers.SentientSystems.sendHeldRequest)
		assert.same({}, env.printed)
	end)

	it("keeps the list when only the UI script loads again", function()
		SetAgents({ 1 })

		Game.run(env, "UI/SentientSystemsCore_UI.lua")

		assert.same({ 1 }, env.ExposedMembers.SentientSystems.agentPlayers)
	end)
end)

describe("an agent that is done", function()
	local calls

	before_each(function()
		calls = {}
		env.SentientSystems_ForgetEndTurn = function(playerID)
			calls[#calls + 1] = "forget " .. playerID
		end
		env.SentientSystems_CancelDeadMoves = function(playerID)
			calls[#calls + 1] = "cancel " .. playerID
		end
		env.options = { QuickMovement = false, QuickCombat = false }
		SetAgents({ 1, 2 })
		SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true), [2] = Player(2, true, true) })
		env.ExposedMembers.SentientSystems.isTurnDone = function(playerID)
			return playerID == 1
		end
	end)

	it("gets no turn signal when its turn begins again, and keeps its end turn request", function()
		Helpers.Fire(env.Events, "PlayerTurnActivated", 1, false)

		assert.same({}, env.printed)
		assert.same({ "cancel 1" }, calls)
	end)

	it("gets no turn signal from a second round of the same turn", function()
		Helpers.Fire(env.Events, "PlayerTurnActivated", 1, true)

		assert.same({}, env.printed)
		assert.same({ "cancel 1" }, calls)
	end)

	it("leaves the signal of an agent that isn't done", function()
		env.options = {}

		Helpers.Fire(env.Events, "PlayerTurnActivated", 2, false)

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 2 12 again 1" }, env.printed)
		assert.same({ "cancel 2", "forget 2" }, calls)
	end)

	it("is left out of the resync", function()
		env.options = {}

		env.SentientSystems_Resync()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 2 12" }, env.printed)
	end)

	it("is never a person, whose end turn request is still forgotten", function()
		env.ExposedMembers.SentientSystems.isTurnDone = function()
			return true
		end

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, false)

		assert.same({}, env.printed)
		assert.same({ "forget 0" }, calls)
	end)

	it("is checked again on each event", function()
		env.options = {}
		Helpers.Fire(env.Events, "PlayerTurnActivated", 1, true)
		env.ExposedMembers.SentientSystems.isTurnDone = function()
			return false
		end
		Helpers.Fire(env.Events, "PlayerTurnActivated", 1, true)

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 1 12" }, env.printed)
	end)
end)

describe("the move checks", function()
	before_each(function()
		SetAgents({ 0 })
	end)

	it("checks an agent player's units when their turn starts", function()
		local checked = {}

		env.SentientSystems_CancelDeadMoves = function(playerID)
			checked[#checked + 1] = playerID
		end
		SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true), [5] = Player(5, false, true) })

		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, true)
		Helpers.Fire(env.Events, "PlayerTurnActivated", 0, false)
		Helpers.Fire(env.Events, "PlayerTurnActivated", 1, true)
		Helpers.Fire(env.Events, "PlayerTurnActivated", 5, true)

		assert.same({ 0, 0 }, checked)
	end)

	it("checks an agent player's unit when its move ends", function()
		local checked = {}

		env.SentientSystems_CancelDeadMove = function(playerID, unitID)
			checked[#checked + 1] = { playerID, unitID }
		end
		SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true), [5] = Player(5, false, true) })

		Helpers.Fire(env.Events, "UnitMoveComplete", 0, 131073, 11, 17)
		Helpers.Fire(env.Events, "UnitMoveComplete", 1, 65537, 3, 4)
		Helpers.Fire(env.Events, "UnitMoveComplete", 5, 22, 1, 1)

		assert.same({ { 0, 131073 } }, checked)
	end)
end)

describe("the diplomacy statement event", function()
	-- The sessions it checks for a goodbye.
	local checked

	before_each(function()
		checked = {}
		env.SentientSystems_CloseGoodbye = function(sessionID)
			checked[#checked + 1] = sessionID
		end
		SetAgents({ 0 })
		SetSeat(0)
	end)

	it("keeps a statement to an agent player, and checks it for a goodbye", function()
		SetPlayers({ [0] = Player(0, true, true) })

		Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })

		assert.same({ [7] = { from = 4, to = 0, SessionID = 7 } }, env.SentientSystems_OpenStatements)
		assert.same({ 7 }, checked)
	end)

	it("leaves a statement to an AI player or a player that doesn't exist", function()
		SetPlayers({ [5] = Player(5, false, true) })

		Helpers.Fire(env.Events, "DiplomacyStatement", 4, 5, { SessionID = 7 })
		Helpers.Fire(env.Events, "DiplomacyStatement", 4, 9, { SessionID = 8 })

		assert.same({}, env.SentientSystems_OpenStatements)
		assert.same({}, checked)
	end)

	it("signals a statement that opened before the player became an agent player", function()
		SetPlayers({ [0] = Player(0, true, false) })
		env.ExposedMembers.SentientSystems.agentPlayers = {}

		Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })
		env.SentientSystems_Resync()
		assert.same({}, env.printed)

		env.ExposedMembers.SentientSystems.agentPlayers = { 0 }
		env.SentientSystems_Resync()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_SESSION 0" }, env.printed)
	end)

	describe("the session signal", function()
		it("prints AGENT_SESSION when a session stays open outside the agent player's turn", function()
			SetPlayers({ [0] = Player(0, true, false) })

			Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })

			assert.same({ "[SENTIENTSYSTEMS] AGENT_SESSION 0" }, env.printed)
		end)

		it("prints nothing during the agent player's turn, which answers the session itself", function()
			SetPlayers({ [0] = Player(0, true, true) })

			Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })

			assert.same({}, env.printed)
		end)

		it("prints AGENT_SESSION for your open screen once the agent takes the seat, and none for you", function()
			env.SentientSystems_OpenStatements[7] = { from = 4, to = 1 }
			SetAgents({ 1 })
			SetDoneAgent(1)
			SetPlayers({ [0] = Player(0, true, false), [1] = Player(1, true, true) })

			Helpers.Fire(env.Events, "LocalPlayerChanged", 0)
			assert.same({}, env.printed)

			SetSeat(1)
			Helpers.Fire(env.Events, "LocalPlayerChanged", 1)
			assert.same({ "[SENTIENTSYSTEMS] AGENT_SESSION 1" }, env.printed)
		end)

		it("prints AGENT_SESSION at the switch of an agent that is done, though its turn is active", function()
			SetPlayers({ [0] = Player(0, true, true) })
			SetDoneAgent(0)

			Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })

			assert.same({ "[SENTIENTSYSTEMS] AGENT_SESSION 0" }, env.printed)
		end)

		it("prints nothing for an agent beside you, whose session is your own screen", function()
			SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true) })
			SetAgents({ 1 })
			SetDoneAgent(1)

			Helpers.Fire(env.Events, "DiplomacyStatement", 0, 1, { SessionID = 7 })
			env.SentientSystems_Resync()

			assert.same({}, env.printed)
		end)

		it("prints nothing for an agent player that was defeated in the seat", function()
			SetPlayers({ [0] = DeadPlayer(0) })

			Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })

			assert.same({}, env.printed)
		end)

		it("prints nothing when the session closed, as a goodbye does", function()
			env.SentientSystems_CloseGoodbye = env.SentientSystems_ForgetSession
			SetPlayers({ [0] = Player(0, true, false) })

			Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })

			assert.same({}, env.printed)
		end)
	end)
end)

describe("the diplomacy session closed event", function()
	it("forgets the statement of the session", function()
		env.SentientSystems_OpenStatements[7] = { from = 4, to = 0 }
		env.SentientSystems_OpenStatements[8] = { from = 5, to = 0 }

		Helpers.Fire(env.Events, "DiplomacySessionClosed", 7)

		assert.same({ [8] = { from = 5, to = 0 } }, env.SentientSystems_OpenStatements)
	end)
end)

describe("the popups", function()
	local function SetLocalPlayer(localPlayer)
		env.Game.GetLocalPlayer = function()
			return localPlayer
		end
	end

	it("closes the popups when a batch of game events or a load ends, or the interface is idle, for an agent player only", function()
		local sweeps = 0

		env.SentientSystems_ClosePopups = function()
			sweeps = sweeps + 1
		end
		SetAgents({ 0 })
		SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true) })

		SetLocalPlayer(0)
		Helpers.Fire(env.Events, "GameCoreEventPublishComplete")
		Helpers.Fire(env.Events, "LoadScreenClose")
		Helpers.Fire(env.Events, "UIIdle")
		SetLocalPlayer(1)
		Helpers.Fire(env.Events, "GameCoreEventPublishComplete")
		Helpers.Fire(env.Events, "LoadScreenClose")
		Helpers.Fire(env.Events, "UIIdle")

		assert.equal(3, sweeps)
	end)

	it("leaves every popup to you with no list and no seat claim", function()
		local calls = {}

		env.SentientSystems_ClosePopups = function()
			calls[#calls + 1] = "close"
		end
		env.LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups = function()
			calls[#calls + 1] = "off"
		end
		SetPlayers({ [0] = Player(0, true, true) })
		SetLocalPlayer(0)

		for _, event in ipairs({ "LoadGameViewStateDone", "LoadScreenClose", "GameCoreEventPublishComplete", "UIIdle" }) do
			Helpers.Fire(env.Events, event)
		end

		assert.same({}, calls)
	end)

	it("closes a unit captured dialog that was raised before the player became an agent player", function()
		local clicks = 0

		local function Control(id, children)
			return {
				GetID = function()
					return id
				end,
				GetChildren = function()
					return children
				end,
				IsHidden = function()
					return false
				end,
				DoLeftClick = function()
					clicks = clicks + 1
				end,
			}
		end

		env.ContextPtr.LookUpControl = function(_, path)
			return path == "/InGame/InGamePopup" and Control("InGamePopup", { Control("PopupRoot", { Control("Button") }) }) or nil
		end
		SetPlayers({ [0] = Player(0, true, true) })
		SetLocalPlayer(0)
		env.ExposedMembers.SentientSystems.agentPlayers = {}

		Helpers.Fire(env.LuaEvents, "OnRaisePopupInGame", "UnitCaptured", {})
		Helpers.Fire(env.Events, "UIIdle")
		assert.equal(0, clicks)

		env.ExposedMembers.SentientSystems.agentPlayers = { 0 }
		Helpers.Fire(env.Events, "UIIdle")
		assert.equal(1, clicks)
	end)

	it("keeps a unit capture for each person on either side", function()
		local noted = {}

		env.SentientSystems_NoteUnitLost = function(playerID, capturerID)
			noted[#noted + 1] = { "lost", playerID, capturerID }
		end
		env.SentientSystems_NoteUnitCaptured = function(playerID, ownerID)
			noted[#noted + 1] = { "captured", playerID, ownerID }
		end
		SetPlayers({ [0] = Player(0, true, true), [5] = Player(5, false, true) })

		Helpers.Fire(env.Events, "UnitCaptured", 0, 77, 0, 5)
		Helpers.Fire(env.Events, "UnitCaptured", 5, 78, 5, 0)
		Helpers.Fire(env.Events, "UnitCaptured", 5, 79, 5, 63)

		assert.same({ { "lost", 0, 5 }, { "captured", 0, 5 } }, noted)
	end)

	it("keeps a village reward of a person's or an agent player's, not of an AI player's", function()
		local noted = {}

		env.SentientSystems_NoteVillageReward = function(...)
			noted[#noted + 1] = { ... }
		end
		-- An agent in a computer slot isn't human between its turns.
		SetAgents({ 4 })
		SetPlayers({ [0] = Player(0, true, true), [4] = Player(4, false, true), [5] = Player(5, false, true) })

		Helpers.Fire(env.Events, "GoodyHutReward", 0, 196608, 11, 12)
		Helpers.Fire(env.Events, "GoodyHutReward", 4, 21, 11, 12)
		Helpers.Fire(env.Events, "GoodyHutReward", 5, 22, 11, 12)

		assert.same({ { 0, 196608, 12 }, { 4, 21, 12 } }, noted)
	end)

	it("keeps a person's concert, not an AI player's", function()
		local noted = {}

		env.SentientSystems_NoteConcert = function(...)
			noted[#noted + 1] = { ... }
		end
		SetPlayers({ [0] = Player(0, true, true), [5] = Player(5, false, true) })

		Helpers.Fire(env.Events, "PostTourismBomb", 0, 21, 4, 5, 2, 1000)
		Helpers.Fire(env.Events, "PostTourismBomb", 5, 22, 4, 5, 2, 1000)

		assert.same({ { 0, 21, 2, 1000 } }, noted)
	end)

	it("turns off the tech, civic, and boost popups when a load ends, for an agent player only", function()
		local turnedOff = 0

		env.LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups = function()
			turnedOff = turnedOff + 1
		end
		SetAgents({ 0 })
		SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true) })

		SetLocalPlayer(0)
		Helpers.Fire(env.Events, "LoadGameViewStateDone")
		SetLocalPlayer(1)
		Helpers.Fire(env.Events, "LoadGameViewStateDone")

		assert.equal(1, turnedOff)
	end)

	describe("with you in seat 0 and an agent in seat 1", function()
		before_each(function()
			SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true) })
			env.ExposedMembers.SentientSystems.agentPlayers = { 1 }
		end)

		it("leaves an open popup and leader screen to you, and closes them for the agent", function()
			local closed = {}
			local controls = {
				["/InGame/EraReviewPopup"] = { name = "EraReviewPopup" },
				["/InGame/DiplomacyActionView"] = {
					IsHidden = function()
						return false
					end,
				},
				["/InGame/DiplomacyActionView/CloseButton"] = {
					DoLeftClick = function()
						closed[#closed + 1] = "DiplomacyActionView"
					end,
				},
			}

			env.ContextPtr.LookUpControl = function(_, path)
				return controls[path]
			end
			env.UIManager = {
				IsInPopupQueue = function()
					return true
				end,
				DequeuePopup = function(_, context)
					closed[#closed + 1] = context.name
				end,
			}
			env.DiplomacyManager = {
				FindOpenSessionID = function()
					return nil
				end,
			}

			for _, event in ipairs({ "GameCoreEventPublishComplete", "LoadScreenClose", "UIIdle" }) do
				SetLocalPlayer(0)
				Helpers.Fire(env.Events, event)
				assert.same({}, closed)

				SetLocalPlayer(1)
				Helpers.Fire(env.Events, event)
				assert.same({ "EraReviewPopup", "DiplomacyActionView" }, closed)
				closed = {}
			end
		end)

		it("keeps your tech, civic, and boost popups on", function()
			local turnedOff = 0

			env.LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups = function()
				turnedOff = turnedOff + 1
			end

			SetLocalPlayer(0)
			Helpers.Fire(env.Events, "LoadGameViewStateDone")
			assert.equal(0, turnedOff)

			SetLocalPlayer(1)
			Helpers.Fire(env.Events, "LoadGameViewStateDone")
			assert.equal(1, turnedOff)
		end)

		it("keeps an AI's statement to you, and leaves open a goodbye that it would close for the agent", function()
			local checked = {}

			env.SentientSystems_CloseGoodbye = function(sessionID)
				checked[#checked + 1] = sessionID
			end

			Helpers.Fire(env.Events, "DiplomacyStatement", 4, 0, { SessionID = 7 })
			Helpers.Fire(env.Events, "DiplomacyStatement", 4, 1, { SessionID = 8 })

			assert.equal(0, env.SentientSystems_OpenStatements[7].to)
			assert.same({ 8 }, checked)
		end)
	end)
end)

describe("SentientSystems_SetSeatClaim", function()
	local calls

	before_each(function()
		calls = {}

		local function Record(name)
			return function(...)
				calls[#calls + 1] = { name, ... }
			end
		end

		env.SentientSystems_CloseGoodbyes = Record("goodbyes")
		env.SentientSystems_ClosePopups = Record("popups")
		env.LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups = Record("off")
		env.LuaEvents.TutorialUIRoot_EnableTechAndCivicPopups = Record("on")
		env.Game.GetLocalPlayer = function()
			return 0
		end
		SetPlayers({ [0] = Player(0, true, true), [5] = Player(5, false, true) })
	end)

	it("makes only the local player an agent player, until it's cleared", function()
		env.SentientSystems_SetSeatClaim(true)
		env.SentientSystems_Resync()
		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 0 12" }, env.printed)

		env.printed = {}
		env.SentientSystems_SetSeatClaim(false)
		env.SentientSystems_Resync()
		assert.same({}, env.printed)
	end)

	it("closes the goodbyes, then the popups, and turns the tech popups off, then on again when cleared", function()
		env.SentientSystems_SetSeatClaim(true)
		assert.same({ { "goodbyes", 0 }, { "popups" }, { "off" } }, calls)

		calls = {}
		env.SentientSystems_SetSeatClaim(false)
		assert.same({ { "on" } }, calls)
	end)

	it("tells the agent players mod of the claim, and shares the sessions with it", function()
		local shared = env.ExposedMembers.SentientSystems

		assert.is_false(shared.isSeatClaimed())
		env.SentientSystems_SetSeatClaim(true)
		assert.is_true(shared.isSeatClaimed())
		assert.equal(env.SentientSystems_FindSessionFromOther, shared.findSessionFromOther)
		assert.equal(env.SentientSystems_CloseSessions, shared.closeSessions)
	end)

	it("leaves the tech popups as they are when there was no claim to clear", function()
		env.SentientSystems_SetSeatClaim(false)

		assert.same({}, calls)
	end)

	it("changes nothing for you when the lobby's list leaves your seat out", function()
		env.ExposedMembers.SentientSystems.agentPlayers = { 5 }

		env.SentientSystems_SetSeatClaim(true)
		env.SentientSystems_Resync()

		assert.same({}, calls)
		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 5 12" }, env.printed)
		assert.same({ 5 }, env.ExposedMembers.SentientSystems.agentPlayers)
	end)
end)

describe("SentientSystems_Resync", function()
	before_each(function()
		SetAgents({ 0, 1 })
	end)

	it("prints AGENT_TURN for each agent player whose turn is active", function()
		SetPlayers({
			[0] = Player(0, true, true),
			[1] = Player(1, true, false),
			[5] = Player(5, false, true),
		})

		env.SentientSystems_Resync()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 0 12" }, env.printed)
	end)

	-- The game read 0 for both options when they were off, on 2026-11-27.
	it("prints OPTION_OFF before AGENT_TURN for an option that's off", function()
		env.options = { QuickMovement = 1, QuickCombat = 0 }
		SetPlayers({ [0] = Player(0, true, true) })

		env.SentientSystems_Resync()

		assert.same({
			"[SENTIENTSYSTEMS] OPTION_OFF QuickCombat",
			"[SENTIENTSYSTEMS] AGENT_TURN 0 12",
		}, env.printed)
	end)

	it("prints nothing between turns, even with an option off", function()
		env.options = { QuickMovement = 0, QuickCombat = 0 }
		SetPlayers({ [0] = Player(0, true, false) })

		env.SentientSystems_Resync()

		assert.same({}, env.printed)
	end)

	it("prints AGENT_SESSION at the switch of an agent that is done", function()
		env.SentientSystems_OpenStatements[7] = { from = 4, to = 1 }
		SetSeat(1)
		SetDoneAgent(1)
		SetPlayers({ [0] = Player(0, true, true), [1] = Player(1, true, true) })

		env.SentientSystems_Resync()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_TURN 0 12", "[SENTIENTSYSTEMS] AGENT_SESSION 1" }, env.printed)
	end)

	it("prints AGENT_SESSION between turns for an agent player with a leader screen waiting", function()
		env.SentientSystems_OpenStatements[7] = { from = 4, to = 1 }
		SetSeat(1)
		SetPlayers({
			[0] = Player(0, true, false),
			[1] = Player(1, true, false),
			[5] = Player(5, false, false),
		})

		env.SentientSystems_Resync()

		assert.same({ "[SENTIENTSYSTEMS] AGENT_SESSION 1" }, env.printed)
	end)
end)

describe("the load signal", function()
	it("prints LOAD_READY for a new game when the loading screen shows its button", function()
		Helpers.Fire(env.Events, "LoadGameViewStateDone")

		assert.same({ "[SENTIENTSYSTEMS] LOAD_READY new" }, env.printed)
	end)

	it("says that a loaded game is a saved one", function()
		env.isSavedGame = true
		Helpers.Fire(env.Events, "LoadGameViewStateDone")

		assert.same({ "[SENTIENTSYSTEMS] LOAD_READY saved" }, env.printed)
	end)

	it("prints GAME_READY with the turn when the loading screen closes", function()
		Helpers.Fire(env.Events, "LoadScreenClose")

		assert.same({ "[SENTIENTSYSTEMS] GAME_READY 12" }, env.printed)
	end)

	it("turns off auto-start when the loading screen closes", function()
		Helpers.Fire(env.Events, "LoadScreenClose")

		assert.is_false(env.autoStart)
	end)

	it("prints GAME_EXIT with the turn on an exit to the main menu", function()
		Helpers.Fire(env.Events, "ExitToMainMenu")

		assert.same({ "[SENTIENTSYSTEMS] GAME_EXIT 12" }, env.printed)
	end)
end)

describe("the game over signal", function()
	before_each(function()
		env.GameInfo = {
			Victories = { [3] = { VictoryType = "VICTORY_CULTURE" } },
			Defeats = { [1] = { DefeatType = "DEFEAT_ELIMINATED" } },
		}
		SetAgents({ 0 })
		SetPlayers({ [0] = Player(0, true, false), [1] = Player(1, false, false, 0), [2] = Player(2, false, false) })
	end)

	local function CurrentCheckpoint()
		return env.ExposedMembers.SentientSystems.getCheckpoint()
	end

	it("prints GAME_OVER with the victory, each player on the winning team, and the win's checkpoint ID and the next", function()
		local won = CurrentCheckpoint()

		Helpers.Fire(env.Events, "TeamVictory", 0, 3, 7)

		assert.are_not.equal(won, CurrentCheckpoint())
		assert.same({ "[SENTIENTSYSTEMS] GAME_OVER 12 VICTORY_CULTURE 0 1 checkpoint " .. won .. " " .. CurrentCheckpoint() }, env.printed)
	end)

	it("prints GAME_OVER with no checkpoint ID when the game has none", function()
		env.properties.SENTIENT_SYSTEMS_CHECKPOINT = nil

		Helpers.Fire(env.Events, "TeamVictory", 0, 3, 7)

		assert.same({ "[SENTIENTSYSTEMS] GAME_OVER 12 VICTORY_CULTURE 0 1" }, env.printed)
	end)

	it("still prints GAME_OVER when the next ID can't be written", function()
		env.Game.SetProperty = nil

		Helpers.Fire(env.Events, "TeamVictory", 0, 3, 7)

		assert.equal(2, #env.printed)
		assert.matches("^%[SENTIENTSYSTEMS%] ERROR UseCheckpoint ", env.printed[1])
		assert.equal("[SENTIENTSYSTEMS] GAME_OVER 12 VICTORY_CULTURE 0 1", env.printed[2])
	end)

	it("prints the default victory for one the game has no row for", function()
		Helpers.Fire(env.Events, "TeamVictory", 2, 99, 7)

		assert.matches("^%[SENTIENTSYSTEMS%] GAME_OVER 12 VICTORY_DEFAULT 2 checkpoint ", env.printed[1])
	end)

	it("prints AGENT_DEFEATED with the defeat when an agent player is defeated", function()
		SetAgents({ 0, 1 })

		Helpers.Fire(env.Events, "PlayerDefeat", 0, 1, 7)

		assert.same({ "[SENTIENTSYSTEMS] AGENT_DEFEATED 0 12 DEFEAT_ELIMINATED" }, env.printed)
	end)

	it("keeps the checkpoint ID when an agent player is defeated", function()
		local before = CurrentCheckpoint()

		Helpers.Fire(env.Events, "PlayerDefeat", 0, 1, 7)

		assert.equal(before, CurrentCheckpoint())
	end)

	it("prints the default defeat for one the game has no row for", function()
		SetAgents({ 0, 1 })

		Helpers.Fire(env.Events, "PlayerDefeat", 0, 99, 7)

		assert.same({ "[SENTIENTSYSTEMS] AGENT_DEFEATED 0 12 DEFEAT_DEFAULT" }, env.printed)
	end)

	it("prints NO_AGENTS_LEFT after the defeat of the last agent player", function()
		SetAgents({ 0, 1 })
		SetPlayers({ [0] = Player(0, true, false), [1] = DeadPlayer(1), [2] = Player(2, true, false) })

		Helpers.Fire(env.Events, "PlayerDefeat", 0, 1, 7)

		assert.same({
			"[SENTIENTSYSTEMS] AGENT_DEFEATED 0 12 DEFEAT_ELIMINATED",
			"[SENTIENTSYSTEMS] NO_AGENTS_LEFT 12",
		}, env.printed)
	end)

	it("prints NO_AGENTS_LEFT after the defeat of the claimed seat", function()
		SetAgents(nil)
		SetSeat(0)
		env.SentientSystems_CloseGoodbyes = function() end
		env.SentientSystems_ClosePopups = function() end
		env.LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups = function() end
		env.SentientSystems_SetSeatClaim(true)

		Helpers.Fire(env.Events, "PlayerDefeat", 0, 1, 7)

		assert.same({
			"[SENTIENTSYSTEMS] AGENT_DEFEATED 0 12 DEFEAT_ELIMINATED",
			"[SENTIENTSYSTEMS] NO_AGENTS_LEFT 12",
		}, env.printed)
	end)

	it("prints NO_AGENTS_LEFT on a resync once every agent player is defeated", function()
		SetPlayers({ [0] = DeadPlayer(0), [2] = Player(2, true, true) })

		env.SentientSystems_Resync()

		assert.same({ "[SENTIENTSYSTEMS] NO_AGENTS_LEFT 12" }, env.printed)
	end)

	it("prints nothing on a resync while an agent player lives", function()
		SetAgents({ 0, 1 })
		SetPlayers({ [0] = DeadPlayer(0), [1] = Player(1, true, false) })

		env.SentientSystems_Resync()

		assert.same({}, env.printed)
	end)

	it("prints nothing on a resync in a game with no agent player", function()
		SetAgents({})

		env.SentientSystems_Resync()

		assert.same({}, env.printed)
	end)

	it("prints nothing on a resync when the claimed seat holds no player", function()
		SetAgents(nil)
		SetSeat(-1)
		env.SentientSystems_SetSeatClaim(true)

		env.SentientSystems_Resync()

		assert.same({}, env.printed)
	end)

	it("prints nothing when an AI player is defeated", function()
		Helpers.Fire(env.Events, "PlayerDefeat", 2, 1, 7)

		assert.same({}, env.printed)
	end)
end)
