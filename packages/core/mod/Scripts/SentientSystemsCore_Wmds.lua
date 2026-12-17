-- WMD rules: docs/findings/state/wmds.md

-- As OnWMDUpdate in TopPanel.lua, which hides a count at 0.
function SentientSystems_GetWmdStockpile(player)
	local wmds = player:GetWMDs()
	local stockpile = nil

	for row in GameInfo.WMDs() do
		local count = wmds:GetWeaponCount(row.Index)

		if count > 0 then
			stockpile = stockpile or {}
			stockpile[row.WeaponType] = count
		end
	end

	return stockpile
end

-- CanStartOperation allows it with no moves left, though the panel hides it.
function SentientSystems_CanUnitLaunch(unit, wmd)
	if unit:GetMovesRemaining() <= 0 then
		return false, nil
	end

	local parameters = { [UnitOperationTypes.PARAM_WMD_TYPE] = wmd.Index }

	return UnitManager.CanStartOperation(unit, UnitOperationTypes.WMD_STRIKE, nil, parameters, true)
end

-- As CityBannerManager.lua finds one.
function SentientSystems_IsSilo(plot)
	local improvement = GameInfo.Improvements[plot:GetImprovementType()]

	return improvement ~= nil and improvement.WeaponSlots > 0
end

-- A silo fires through its city, as ICBMStrike in WorldInput.lua.
function SentientSystems_GetSiloStrikeParams(plot, wmd)
	return {
		[CityCommandTypes.PARAM_WMD_TYPE] = wmd.Index,
		[CityCommandTypes.PARAM_X0] = plot:GetX(),
		[CityCommandTypes.PARAM_Y0] = plot:GetY(),
	}
end

-- As UpdateWMDBanner in CityBannerManager.lua.
function SentientSystems_GetSiloTargets(city, plot, wmd)
	local results = CityManager.GetCommandTargets(city, CityCommandTypes.WMD_STRIKE, SentientSystems_GetSiloStrikeParams(plot, wmd))

	return results and results[CityCommandResults.PLOTS]
end
