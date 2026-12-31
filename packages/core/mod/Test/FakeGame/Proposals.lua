-- Fakes proposals, their items, and answers, kept in env.requests.

local AGREEMENTS = {
	ALLIANCE = 1764885355,
	JOINT_WAR = 594401930,
	MAKE_PEACE = 547027585,
	OPEN_BORDERS = -242352742,
	RESEARCH_AGREEMENT = 1618981909,
	THIRD_PARTY_WAR = -1258934878,
}

local TYPES = { "AGREEMENTS", "CITIES", "GREATWORK", "CAPTIVE", "UNITS", "TECHNOLOGY", "FAVOR" }

return function(env, world, ctx)
	local indexes = ctx.indexes

	for i, name in ipairs(TYPES) do
		env.DealItemTypes[name] = 2 + i
	end

	env.DealAgreementTypes = AGREEMENTS
	env.DealDirection = { INCOMING = 1, OUTGOING = 0 }
	env.GameInfo.DiplomaticActions = {}
	env.GameInfo.Wars = ctx.TypedRows({}, "WarType")

	for name, hash in pairs(AGREEMENTS) do
		env.GameInfo.DiplomaticActions[hash] = { DiplomaticActionType = "DIPLOACTION_" .. name }
	end

	-- Any other kind waits 5 turns after a denouncement.
	local WAITS = { SURPRISE_WAR = -1, PROTECTORATE_WAR = 0 }

	local CIVICS = { HOLY_WAR = "CIVIC_DIPLOMATIC_SERVICE" }

	for name in pairs(env.WarTypes) do
		if name ~= "NO_WAR" then
			local action = "DIPLOACTION_DECLARE_" .. name

			env.GameInfo.DiplomaticActions[action] = {
				DiplomaticActionType = action,
				DenouncementTurnsRequired = WAITS[name] or 5,
				InitiatorPrereqCivic = CIVICS[name],
			}
		end
	end

	-- waitingDeals lists the players whose deals wait for this player.
	local function HasDealFrom(playerID, otherID)
		for _, fromID in ipairs(((world.players or {})[playerID] or {}).waitingDeals or {}) do
			if fromID == otherID then
				return true
			end
		end

		return false
	end

	-- In a local game only the sender's side shows the deal.
	function env.DealManager.HasPendingDeal(playerID, otherID)
		return HasDealFrom(otherID, playerID) or (not world.noDealNotices and HasDealFrom(playerID, otherID))
	end

	env.DiplomacyActionTypes = { DENOUNCE = -1778523048, MAKE_DEAL = -2065048438 }

	function env.NotificationManager.GetList(playerID)
		local list = {}

		for i in ipairs(not world.noDealNotices and world.players[playerID].waitingDeals or {}) do
			list[i] = i
		end

		return list
	end

	function env.NotificationManager.Find(playerID, notificationID)
		local values = {
			FromPlayer = world.players[playerID].waitingDeals[notificationID],
			StatementType = env.DiplomacyActionTypes.MAKE_DEAL,
		}

		return {
			GetTypeName = function()
				return "NOTIFICATION_DIPLOMACY_SESSION"
			end,
			GetValue = function(_, name)
				return values[name]
			end,
		}
	end

	-- The rows that the items' values name, in the tables that hold them.
	local TABLES = {
		RESOURCES = { "Resources", "ResourceType" },
		TECHNOLOGY = { "Technologies", "TechnologyType" },
	}

	for _, data in pairs(world.players or {}) do
		for _, proposal in pairs(data.proposals or {}) do
			for _, item in ipairs(proposal.items or {}) do
				local row = TABLES[item.type]

				if row and type(item.value) == "string" then
					ctx.AddRow(row[1], row[2], item.value)
				end

				if item.sub == "RESEARCH_AGREEMENT" then
					ctx.AddRow("Technologies", "TechnologyType", item.value)
				end

				if item.sub == "ALLIANCE" then
					ctx.AddRow("Alliances", "AllianceType", item.value)
				end

				if item.war then
					ctx.AddRow("Wars", "WarType", item.war)
				end
			end
		end
	end

	local function Value(item)
		return type(item.value) == "string" and indexes[item.value] or item.value or -1
	end

	local function Item(data)
		local item = {}

		function item.GetID()
			return data.id
		end
		function item.GetType()
			return env.DealItemTypes[data.type]
		end
		function item.GetSubType()
			return AGREEMENTS[data.sub] or data.sub or 0
		end
		function item.GetFromPlayerID()
			return data.from
		end
		function item.GetAmount()
			return data.amount or 0
		end
		function item.GetDuration()
			return data.duration or 0
		end
		function item.GetValueType()
			return Value(data)
		end
		function item.GetValueTypeID()
			return data.typeID
		end
		function item.GetValueTypeNameID()
			return data.name
		end
		function item.GetParameterValue()
			return data.war and indexes[data.war] or -1
		end
		function item.IsUnacceptable()
			return data.unacceptable == true
		end
		function item.IsLocked()
			return data.locked == true
		end

		return item
	end

	local function Deal(proposal)
		local items, byID, deal = {}, {}, {}

		for i, data in ipairs(proposal.items or {}) do
			items[i] = Item(data)
			byID[data.id] = items[i]
		end

		function deal.Items()
			local i = 0

			return function()
				i = i + 1

				return items[i]
			end
		end
		function deal.GetItemCount()
			return #items
		end
		function deal.GetItemParent(_, item)
			for i, data in ipairs(proposal.items) do
				if items[i] == item then
					return byID[data.parent]
				end
			end
		end
		function deal.IsGift()
			return proposal.gift == true
		end
		function deal.IsValid()
			return proposal.valid ~= false
		end
		function deal.Validate() end

		return deal
	end

	-- The peace action fills it.
	local function OutgoingDeal()
		local deal = {}

		function deal.AddItemOfType(_, itemType, fromID)
			local entry = { type = itemType, from = fromID }
			local item = {}

			env.requests[#env.requests + 1] = { item = entry }

			function item.SetSubType(_, subType)
				entry.sub = subType
			end
			function item.SetLocked(_, locked)
				entry.locked = locked
			end

			return item
		end
		function deal.Validate()
			env.requests[#env.requests + 1] = { validate = true }
		end

		return deal
	end

	function env.DealManager.GetWorkingDeal(direction, playerID, otherID)
		if direction == env.DealDirection.OUTGOING then
			return OutgoingDeal()
		end

		return Deal((world.players[playerID].proposals or {})[otherID] or {})
	end

	function env.DealManager.ClearWorkingDeal(direction, playerID, otherID)
		env.requests[#env.requests + 1] = { clear = { direction, playerID, otherID } }
	end

	env.DealProposalAction = { ACCEPTED = 1, REJECTED = 2, PROPOSED = 4 }

	function env.DealManager.CopyIncomingToOutgoingWorkingDeal(playerID, otherID)
		env.requests[#env.requests + 1] = { copy = { playerID, otherID } }
	end

	function env.DealManager.SendWorkingDeal(action, playerID, otherID)
		env.requests[#env.requests + 1] = { send = { action, playerID, otherID } }
	end

	local sessions, requested = {}, {}

	env.DiplomacyManager = {
		-- Drops any other: docs/findings/actions/diplomacy/denouncements.md
		SendAction = function(playerID, otherID, action)
			local localID = env.Game.GetLocalPlayer()

			if world.sendsAnyAction or playerID == localID or otherID == localID then
				env.requests[#env.requests + 1] = { action = { playerID, otherID, action } }
			end
		end,
		FindOpenSessionID = function(playerID, otherID)
			local proposal = (world.players[playerID] or {}).proposals
			proposal = (proposal or {})[otherID] or requested[otherID]

			if proposal == nil then
				return -1
			end

			sessions[#sessions + 1] = { ToPlayer = playerID, FromPlayer = proposal.started == false and playerID or otherID }

			return #sessions
		end,
		GetSessionInfo = function(sessionID)
			return sessions[sessionID]
		end,
		AddResponse = function(sessionID, playerID, response)
			env.requests[#env.requests + 1] = { response = { sessionID, playerID, response } }
		end,
		CloseSession = function(sessionID)
			env.requests[#env.requests + 1] = { close = sessionID }
		end,
		RequestSession = function(playerID, otherID, sessionType)
			env.requests[#env.requests + 1] = { session = { playerID, otherID, sessionType } }
			requested[otherID] = { started = false }
		end,
	}
end
