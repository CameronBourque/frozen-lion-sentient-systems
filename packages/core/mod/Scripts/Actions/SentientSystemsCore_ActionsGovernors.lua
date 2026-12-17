-- Governors, Rise and Fall: docs/design/core/mod/actions/governors.md

SentientSystems_Include("SentientSystemsCore_Governors")

local function FindGovernor(playerID, typeName)
	local player = SentientSystems_GetPlayer(playerID)
	local failure = SentientSystems_GetGovernorsClosedReason(player)

	if failure ~= nil then
		return nil, nil, failure
	end

	local definition = type(typeName) == "string" and GameInfo.Governors[typeName] or nil

	if definition == nil then
		return nil, nil, tostring(typeName) .. " isn't a governor. Use a type from the governors choice."
	end

	return player:GetGovernors(), definition, nil
end

local function FindAppointed(governors, definition)
	local _, list = governors:GetGovernorList()

	for _, governor in ipairs(list or {}) do
		if governor:GetType() == definition.Index then
			return governor, nil
		end
	end

	return nil, "You haven't appointed " .. definition.GovernorType .. ". Appoint them first."
end

-- As Refresh in GovernorPanel.lua.
local function GetAppointFailure(governors, definition)
	local typeName = definition.GovernorType

	if governors:HasGovernor(definition.Hash) then
		return "You have appointed " .. typeName .. " already."
	end

	if not SentientSystems_IsAppointable(governors, definition) then
		return "You can't appoint " .. typeName .. ". Use a type from the governors choice."
	end

	if not governors:CanAppoint() then
		return "You have no governor title to spend. The governors choice lists appointments once you do."
	end

	return nil
end

local function AppointGovernor(playerID, typeName)
	local governors, definition, failure = FindGovernor(playerID, typeName)

	failure = failure or GetAppointFailure(governors, definition)

	if failure ~= nil then
		return failure
	end

	UI.RequestPlayerOperation(playerID, PlayerOperations.APPOINT_GOVERNOR, { [PlayerOperations.PARAM_GOVERNOR_TYPE] = definition.Index })

	return nil
end

local function FindPromotion(definition, typeName)
	for _, row in ipairs(SentientSystems_GetPromotionRows(definition)) do
		if row.GovernorPromotionType == typeName then
			return row, nil
		end
	end

	return nil, tostring(typeName) .. " isn't a promotion of " .. definition.GovernorType .. ". Use a type from the governors choice."
end

-- A Secret Society's later promotions wait for an era.
local function GetEraWait(promotion)
	local current = Game.GetEras():GetCurrentEra()

	for row in GameInfo.GovernorPromotionConditions() do
		local needed = row.EarliestGameEra and GameInfo.Eras[row.EarliestGameEra]

		if row.GovernorPromotionType == promotion.GovernorPromotionType and needed and current ~= nil then
			if GameInfo.Eras[current].ChronologyIndex < needed.ChronologyIndex then
				return row.EarliestGameEra
			end
		end
	end

	return nil
end

-- CanPromoteGovernor can't tell no title from none earnable.
local function GetPromoteFailure(governors, governor, definition, promotion)
	local typeName, promotionType = definition.GovernorType, promotion.GovernorPromotionType

	if governor:HasPromotion(promotion.Hash) then
		return typeName .. " has " .. promotionType .. " already."
	end

	if governors:GetGovernorPoints() - governors:GetGovernorPointsSpent() <= 0 then
		return "You have no governor title to spend on " .. typeName .. ". The governors choice lists promotions once you do."
	end

	if governors:CanPromoteGovernor(definition.Hash) and SentientSystems_IsPromotionEarnable(governors, governor, definition, promotion) then
		return nil
	end

	local era = GetEraWait(promotion)

	if era ~= nil then
		return typeName .. " can't earn " .. promotionType .. " before " .. era .. "."
	end

	return typeName .. " can't earn " .. promotionType .. " yet. Use a type from the governors choice."
end

local function PromoteGovernor(playerID, typeName, promotionType)
	local governors, definition, failure = FindGovernor(playerID, typeName)
	local governor, promotion

	if failure == nil then
		governor, failure = FindAppointed(governors, definition)
	end

	if failure == nil then
		promotion, failure = FindPromotion(definition, promotionType)
	end

	failure = failure or GetPromoteFailure(governors, governor, definition, promotion)

	if failure ~= nil then
		return failure
	end

	local parameters = {
		[PlayerOperations.PARAM_GOVERNOR_TYPE] = definition.Index,
		[PlayerOperations.PARAM_GOVERNOR_PROMOTION_TYPE] = promotion.Index,
	}

	UI.RequestPlayerOperation(playerID, PlayerOperations.PROMOTE_GOVERNOR, parameters)

	return nil
end

-- As Refresh in GovernorPanel.lua.
local function GetAssignableFailure(governor, definition)
	if SentientSystems_IsCannotAssign(definition) then
		return definition.GovernorType .. " can't be assigned to a city."
	end

	if not SentientSystems_IsAssignable(governor, definition) then
		return definition.GovernorType .. " is neutralized for " .. governor:GetNeutralizedTurns() .. " more turns."
	end

	return nil
end

-- As RefreshBottomPanel in GovernorAssignmentChooser.lua.
local function FindTarget(player, governors, governor, definition, owner, cityID)
	local current = governor:GetAssignedCity()

	if current ~= nil and current:GetOwner() == owner and current:GetID() == cityID then
		return nil, definition.GovernorType .. " is in that city already."
	end

	for _, target in ipairs(SentientSystems_GetAssignTargets(player, governors, governor, definition)) do
		local city = target.city

		if city:GetOwner() == owner and city:GetID() == cityID then
			if target.reasons ~= nil then
				return nil, definition.GovernorType .. " can't go to " .. Locale.Lookup(city:GetName()) .. ". " .. table.concat(target.reasons, " ")
			end

			return city, nil
		end
	end

	return nil, "City " .. tostring(cityID) .. " of player " .. tostring(owner) .. " isn't a place " .. definition.GovernorType .. " can go. Use a city from the governors choice."
end

local function AssignGovernor(playerID, typeName, owner, cityID)
	local governors, definition, failure = FindGovernor(playerID, typeName)
	local governor

	if failure == nil then
		governor, failure = FindAppointed(governors, definition)
	end

	failure = failure or GetAssignableFailure(governor, definition)

	if failure == nil then
		_, failure = FindTarget(SentientSystems_GetPlayer(playerID), governors, governor, definition, owner, cityID)
	end

	if failure ~= nil then
		return failure
	end

	local parameters = {
		[PlayerOperations.PARAM_GOVERNOR_TYPE] = definition.Index,
		[PlayerOperations.PARAM_PLAYER_ONE] = owner,
		[PlayerOperations.PARAM_CITY_DEST] = cityID,
	}

	UI.RequestPlayerOperation(playerID, PlayerOperations.ASSIGN_GOVERNOR, parameters)

	return nil
end

function SentientSystems_AppointGovernor(playerID, governor)
	return SentientSystems_RunAction("AppointGovernor", AppointGovernor, playerID, governor)
end

function SentientSystems_PromoteGovernor(playerID, governor, promotion)
	return SentientSystems_RunAction("PromoteGovernor", PromoteGovernor, playerID, governor, promotion)
end

function SentientSystems_AssignGovernor(playerID, governor, owner, cityID)
	return SentientSystems_RunAction("AssignGovernor", AssignGovernor, playerID, governor, owner, cityID)
end
