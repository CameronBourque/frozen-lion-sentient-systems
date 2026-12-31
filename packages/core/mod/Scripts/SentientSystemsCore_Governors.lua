-- Governor rules: docs/findings/choices/governors.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Visibility")
SentientSystems_Include("SentientSystemsCore_Text")

-- The name and description the game shows for a still-hidden promotion.
local HIDDEN_NAME_KEY = "LOC_GOVERNOR_PROMOTION_UNKNOWN_NAME"
local HIDDEN_DESCRIPTION_KEY = "LOC_GOVERNOR_PROMOTION_UNKNOWN_DESCRIPTION"

-- As CreatePromotionTree in GovernorDetailsPanel.lua.
function SentientSystems_GetPromotionRows(definition)
	local rows = {}

	for set in GameInfo.GovernorPromotionSets() do
		if set.GovernorType == definition.GovernorType then
			rows[#rows + 1] = GameInfo.GovernorPromotions[set.GovernorPromotion]
		end
	end

	return rows
end

-- As IsCannotAssign in GovernorSupport.lua: only a Secret Society.
function SentientSystems_IsCannotAssign(definition)
	if GameInfo.GovernorsCannotAssign ~= nil then
		for row in GameInfo.GovernorsCannotAssign() do
			if row.GovernorType == definition.GovernorType then
				return row.CannotAssign
			end
		end
	end

	return false
end

-- As IsPromotionHidden and HasPromotionPrerequisites.
function SentientSystems_IsPromotionHidden(promotion, governor)
	local hiddenWithoutPrerequisites = false

	if GameInfo.GovernorPromotionConditions ~= nil then
		for row in GameInfo.GovernorPromotionConditions() do
			if row.GovernorPromotionType == promotion.GovernorPromotionType then
				hiddenWithoutPrerequisites = row.HiddenWithoutPrereqs
			end
		end
	end

	if not hiddenWithoutPrerequisites then
		return false
	end

	if governor == nil then
		return true
	end

	for row in GameInfo.GovernorPromotionPrereqs() do
		if row.GovernorPromotionType == promotion.GovernorPromotionType then
			local prerequisite = GameInfo.GovernorPromotions[row.PrereqGovernorPromotion]

			if prerequisite ~= nil and not governor:HasPromotion(prerequisite.Hash) then
				return true
			end
		end
	end

	return false
end

-- As GetPromotionHiddenName and GetPromotionHiddenDescription.
function SentientSystems_GetPromotionTexts(promotion, governor)
	if not SentientSystems_IsPromotionHidden(promotion, governor) then
		return Locale.Lookup(promotion.Name), SentientSystems_LookupText(promotion.Description), nil
	end

	local name = Locale.Lookup(HIDDEN_NAME_KEY)
	local description = Locale.Lookup(HIDDEN_DESCRIPTION_KEY)

	return name ~= HIDDEN_NAME_KEY and name or "?", description ~= HIDDEN_DESCRIPTION_KEY and SentientSystems_CleanText(description) or "?", true
end

-- As Refresh in GovernorPanel.lua, and IsReadOnly.
function SentientSystems_GetGovernorsClosedReason(player)
	if player.GetGovernors == nil then
		return "This game has no governors. They come with Rise and Fall."
	end

	if SentientSystems_HasExpansion2() and Game.GetWorldCongress():IsInSession() then
		return "The World Congress is in session. Act on governors after it ends."
	end

	return nil
end

-- As Refresh in GovernorPanel.lua.
function SentientSystems_IsAppointable(governors, definition)
	return not governors:HasGovernor(definition.Hash) and governors:CanEverAppointGovernor(definition.Hash)
end

-- As CreatePromotionTree in GovernorDetailsPanel.lua.
function SentientSystems_IsPromotionEarnable(governors, governor, definition, promotion)
	return not governor:HasPromotion(promotion.Hash) and governors:CanEarnPromotion(definition.Hash, promotion.Hash)
end

-- Not for a Secret Society, nor for a neutralized governor.
function SentientSystems_IsAssignable(governor, definition)
	return not SentientSystems_IsCannotAssign(definition) and governor:GetNeutralizedTurns() == 0
end

-- As RefreshBottomPanel in GovernorAssignmentChooser.lua.
local function GetBlockedReasons(governors, definition, city)
	local allowed, results = governors:CanAssignGovernor(definition.Hash, city, true)

	if allowed then
		return nil
	end

	return SentientSystems_GetFailureReasons(results, PlayerOperationResults.FAILURE_REASONS)
end

-- As RefreshBottomPanel and AddCityInstance.
function SentientSystems_GetAssignTargets(player, governors, governor, definition)
	local current = governor:GetAssignedCity()
	local targets = {}

	local function Add(city, reasons)
		if current == nil or current:GetOwner() ~= city:GetOwner() or current:GetID() ~= city:GetID() then
			targets[#targets + 1] = { city = city, reasons = reasons }
		end
	end

	for _, city in player:GetCities():Members() do
		Add(city)
	end

	if governor:IsGovernCityState() then
		for _, cityState in ipairs(PlayerManager.GetAliveMinors()) do
			local influence = cityState:GetInfluence()

			if influence ~= nil and influence:CanReceiveInfluence() and SentientSystems_HasMet(player:GetID(), cityState:GetID()) then
				for _, city in cityState:GetCities():Members() do
					Add(city, GetBlockedReasons(governors, definition, city))
				end
			end
		end
	end

	if governor:CanAssignToMajorCiv() then
		for _, major in ipairs(PlayerManager.GetAliveMajors()) do
			local capital = SentientSystems_HasMet(player:GetID(), major:GetID()) and major:GetCities():GetCapitalCity()

			if capital then
				Add(capital, GetBlockedReasons(governors, definition, capital))
			end
		end
	end

	return targets
end
