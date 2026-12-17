-- Government rules: docs/findings/choices/government.md

include("SentientSystemsCore_Common")

-- As IsPolicyAvailable in both government screens.
function SentientSystems_IsPolicyAvailable(culture, hash)
	if SentientSystems_HasExpansion2() then
		return not culture:IsPolicyBanned(hash) and culture:CanPolicyBeSlotted(hash) and not culture:IsPolicyObsolete(hash)
	end

	return culture:IsPolicyUnlocked(hash) and not culture:IsPolicyObsolete(hash)
end

-- The game takes a change any time, so follow IsAbleToChangePolicies.
function SentientSystems_GetPolicyChangeFailure(playerID, culture)
	if not Game.IsAllowStrategicCommands(playerID) then
		return "You can't change policies while it isn't your turn."
	end

	if culture:PolicyChangeMade() then
		return "You changed policies this turn already."
	end

	if culture:CivicCompletedThisTurn() or culture:GetNumPolicySlotsOpen() > 0 then
		return nil
	end

	local reason = "You can change policies only on a turn you complete a civic, or while a slot is empty."

	if culture:GetCostToUnlockPolicies() > 0 then
		reason = reason .. " The policies choice's unlock pays for a change now."
	end

	return reason
end

-- As RealizeGovernmentsPage in GovernmentScreen.lua.
function SentientSystems_IsGovernmentUnlockHidden(culture)
	if culture:GovernmentChangeMade() or culture:GetCurrentGovernment() == -1 then
		return true
	end

	local unlocked = 0

	for row in GameInfo.Governments() do
		if culture:IsGovernmentUnlocked(row.Hash) then
			unlocked = unlocked + 1
		end
	end

	return unlocked <= 1
end

-- The game's own check is the screen's IsAbleToChangeGovernment.
function SentientSystems_GetGovernmentChangeFailure(playerID, culture)
	if not Game.IsAllowStrategicCommands(playerID) then
		return "You can't change governments while it isn't your turn."
	end

	if not culture:CanChangeGovernmentAtAll() then
		return "You can't change governments yet."
	end

	if culture:GovernmentChangeMade() then
		return "You changed governments this turn already."
	end

	if culture:GetCurrentGovernment() == -1 or culture:CivicCompletedThisTurn() then
		return nil
	end

	local reason = "You can change governments only on a turn you complete a civic."

	if culture:GetCostToUnlockPolicies() > 0 and not SentientSystems_IsGovernmentUnlockHidden(culture) then
		reason = reason .. " The governments choice's unlock pays for a change now."
	end

	return reason
end

-- As RealizeActivePoliciesRows, RealizeGovernmentsPage, and IsReadOnly.
function SentientSystems_GetUnlock(player, culture, hidden)
	local cost = culture:GetCostToUnlockPolicies()

	if hidden or cost == 0 then
		return nil
	end

	local byFaith = GlobalParameters.GOVERNMENT_UNLOCK_WITH_FAITH ~= 0
	local unlock = { cost = cost, yield = byFaith and "YIELD_FAITH" or "YIELD_GOLD" }
	local balance = byFaith and player:GetReligion():GetFaithBalance() or player:GetTreasury():GetGoldBalance()

	if balance < cost then
		unlock.blocked = { SentientSystems_LookupText(byFaith and "LOC_GOVT_NEED_FAITH" or "LOC_GOVT_NEED_GOLD", cost) }
	elseif SentientSystems_HasExpansion2() and Game.GetWorldCongress():IsInSession() then
		unlock.blocked = {}
	end

	return unlock
end
