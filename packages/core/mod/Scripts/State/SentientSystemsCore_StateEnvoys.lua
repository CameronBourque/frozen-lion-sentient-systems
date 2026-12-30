-- Envoys, as GetData in CityStates.lua: docs/design/core/mod/state.md

-- The fewest envoys that make a suzerain, set by hand in CityStates.lua.
local MIN_SUZERAIN_ENVOYS = 3

local KIND_PREFIX = "LEADER_MINOR_CIV_"
local KINDS = { SCIENTIFIC = true, RELIGIOUS = true, TRADE = true, CULTURAL = true, MILITARISTIC = true, INDUSTRIAL = true }

local BONUS_SIZES = { "SMALL", "MEDIUM", "LARGE" }

-- As GetCityStateType in CityStates.lua.
local function GetCityStateKind(playerID)
	local leader = PlayerConfigurations[playerID]:GetLeaderTypeName()
	local row = GameInfo.Leaders[leader]

	for _, typeName in ipairs({ leader, row and row.InheritFrom }) do
		local kind = typeName:sub(#KIND_PREFIX + 1)

		if typeName:sub(1, #KIND_PREFIX) == KIND_PREFIX and KINDS[kind] then
			return kind
		end
	end

	return nil
end

-- As GetBonusText in CityStates.lua.
local function GetKindBonuses(kind)
	local bonuses = {}

	for i, size in ipairs(BONUS_SIZES) do
		bonuses[i] = SentientSystems_LookupText("LOC_MINOR_CIV_" .. kind .. "_TRAIT_" .. size .. "_INFLUENCE_BONUS")
	end

	return bonuses
end

-- As GetSuzerainBonusText in CityStates.lua.
local function GetSuzerainBonus(playerID)
	local leader = PlayerConfigurations[playerID]:GetLeaderTypeName()
	local texts = {}

	for row in GameInfo.LeaderTraits() do
		local trait = row.LeaderType == leader and GameInfo.Traits[row.TraitType]

		if trait and trait.Description ~= nil then
			texts[#texts + 1] = SentientSystems_LookupText(trait.Description)
		end
	end

	return #texts > 0 and table.concat(texts, "\n\n") or nil
end

-- With Gathering Storm a strategic amount is per turn.
local function GetResources(cityState)
	local resources = cityState:GetResources()
	local list = {}

	for row in GameInfo.Resources() do
		local index = row.Index
		local perTurn = resources.GetResourceAccumulationPerTurn and resources:GetResourceAccumulationPerTurn(index) or 0

		if resources:HasResource(index) or resources:HasExportedResource(index) or perTurn > 0 then
			local amount = perTurn > 0 and perTurn or resources:GetResourceAmount(index) + resources:GetExportedResourceAmount(index)

			list[#list + 1] = { type = row.ResourceType, amount = amount }
		end
	end

	return #list > 0 and list or nil
end

-- As GetQuests in CityStates.lua.
local function GetQuests(playerID, cityStateID)
	local manager = Game.GetQuestsManager()
	local quests = {}

	for row in GameInfo.Quests() do
		if manager:HasActiveQuestFromPlayer(playerID, cityStateID, row.Index) then
			quests[#quests + 1] = {
				type = row.QuestType,
				name = SentientSystems_CleanText(manager:GetActiveQuestName(playerID, cityStateID, row.Index)),
				description = SentientSystems_CleanText(manager:GetActiveQuestDescription(playerID, cityStateID, row.Index)),
				reward = SentientSystems_CleanText(manager:GetActiveQuestReward(playerID, cityStateID, row.Index)),
			}
		end
	end

	return #quests > 0 and quests or nil
end

-- Ties keep the game's order, as ViewCityState and AddInfluenceRow.
local function GetInfluencedBy(player, influence)
	local list = {}

	for i, otherID in ipairs(PlayerManager.GetAliveMajorIDs()) do
		local envoys = influence:GetTokensReceived(otherID)

		if envoys > 0 then
			local known = otherID == player:GetID() or player:GetDiplomacy():HasMet(otherID)

			list[#list + 1] = { order = i, envoys = envoys, player = known and otherID or nil, unmet = (not known) or nil }
		end
	end

	table.sort(list, function(a, b)
		if a.envoys ~= b.envoys then
			return a.envoys > b.envoys
		end

		return a.order < b.order
	end)

	for _, entry in ipairs(list) do
		entry.order = nil
	end

	return list
end

-- As GetData in CityStates.lua.
local function GetCityState(player, cityState)
	local playerID = player:GetID()
	local cityStateID = cityState:GetID()
	local influence = cityState:GetInfluence()
	local suzerain = influence:GetSuzerain()
	local most = influence:GetMostTokensReceived()
	local entry = {
		player = cityStateID,
		name = Locale.Lookup(PlayerConfigurations[cityStateID]:GetCivilizationShortDescription()),
		type = GetCityStateKind(cityStateID),
		envoys = influence:GetTokensReceived(playerID),
		suzerainNeeds = math.max(MIN_SUZERAIN_ENVOYS, suzerain == playerID and most or most + 1),
		suzerainBonus = GetSuzerainBonus(cityStateID),
		suzerainBonusDisabled = (influence.IsSuzerainUniqueBonusDisabled and influence:IsSuzerainUniqueBonusDisabled()) or nil,
		resources = GetResources(cityState),
		quests = GetQuests(playerID, cityStateID),
		influencedBy = GetInfluencedBy(player, influence),
		atWar = player:GetDiplomacy():IsAtWarWith(cityStateID) or nil,
		canDeclareWar = SentientSystems_IsWarAllowed(player, cityStateID, "SURPRISE_WAR") or nil,
	}

	if suzerain == playerID or (suzerain >= 0 and player:GetDiplomacy():HasMet(suzerain)) then
		entry.suzerain = suzerain
	elseif suzerain >= 0 then
		entry.suzerainUnmet = true
	end

	return entry
end

-- The Free Cities can't receive envoys, so the screen leaves them out.
local function IsMetCityState(player, minor)
	return minor:GetID() ~= player:GetID()
		and minor:GetInfluence():CanReceiveInfluence()
		and player:GetDiplomacy():HasMet(minor:GetID())
end

-- As DeclareWarPopup_Expansion2.lua; needs Gathering Storm.
local function GetWarGrievances()
	local suzerain = GlobalParameters.GRIEVANCES_SUZERAIN_CITY_STATE_DOW
	local withEnvoys = GlobalParameters.GRIEVANCES_HAVE_ENVOYS_CITY_STATE_DOW

	return suzerain ~= nil and { suzerain = suzerain, withEnvoys = withEnvoys } or nil
end

-- As RealizeListHeader in CityStates.lua.
function SentientSystems_GetEnvoyState(player)
	local influence = player:GetInfluence()
	local cityStates = {}
	local bonuses

	for _, minor in ipairs(PlayerManager.GetAliveMinors()) do
		if IsMetCityState(player, minor) then
			local entry = GetCityState(player, minor)

			cityStates[#cityStates + 1] = entry

			if entry.type ~= nil then
				bonuses = bonuses or {}
				bonuses[entry.type] = bonuses[entry.type] or GetKindBonuses(entry.type)
			end
		end
	end

	return {
		bonuses = bonuses,
		tokens = influence:GetTokensToGive(),
		influence = {
			points = influence:GetPointsEarned(),
			perTurn = influence:GetPointsPerTurn(),
			threshold = influence:GetPointsThreshold(),
			envoys = influence:GetTokensPerThreshold(),
		},
		warGrievances = #cityStates > 0 and GetWarGrievances() or nil,
		cityStates = cityStates,
	}
end
