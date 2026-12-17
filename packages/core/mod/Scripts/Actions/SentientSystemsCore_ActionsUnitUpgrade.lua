-- Upgrade: docs/design/core/mod/actions/units.md

-- The game upgrades a unit to the last one it can reach.
local function GetChain(unitType)
	local chain = {}
	local current = unitType

	while current ~= nil do
		local nextType

		for row in GameInfo.UnitUpgrades() do
			if row.Unit == current then
				nextType = row.UpgradeUnit
			end
		end

		if nextType ~= nil then
			chain[#chain + 1] = GameInfo.Units[nextType]
		end

		current = nextType
	end

	return chain
end

-- Every unit in the chain must exist, so one missing step blocks it.
local function GetMissingPrereq(playerID, chain)
	for _, unit in ipairs(chain) do
		if unit.PrereqTech ~= nil then
			local tech = GameInfo.Technologies[unit.PrereqTech]

			if not Players[playerID]:GetTechs():HasTech(tech.Index) then
				return unit, Locale.Lookup(tech.Name)
			end
		end

		if unit.PrereqCivic ~= nil then
			local civic = GameInfo.Civics[unit.PrereqCivic]

			if not Players[playerID]:GetCulture():HasCivic(civic.Index) then
				return unit, Locale.Lookup(civic.Name)
			end
		end
	end

	return nil
end

-- The loose check gives no reason for no moves or a missing tech.
local function GetUpgradeFailure(playerID, unit, results)
	local chain = GetChain(GameInfo.Units[unit:GetUnitType()].UnitType)

	if #chain == 0 then
		return "This kind of unit has no upgrade."
	end

	if unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	local step, prereq = GetMissingPrereq(playerID, chain)

	if step ~= nil then
		return "The upgrade goes through " .. Locale.Lookup(step.Name) .. ", which needs " .. prereq .. "."
	end

	-- The game names the gold, resources, and territory the player lacks.
	local reasons = SentientSystems_GetFailureReasons(results, UnitCommandResults.FAILURE_REASONS, " ")

	if reasons == nil then
		return "The unit can't upgrade now."
	end

	local becomes = GameInfo.Units[results[UnitCommandResults.UNIT_TYPE]]

	return reasons .. " Upgrading to " .. Locale.Lookup(becomes.Name) .. " costs " .. unit:GetUpgradeCost() .. " gold."
end

-- A fortified, asleep, or alert unit can still upgrade.
SentientSystems_AddUnitAction("upgrade", function(playerID, unit)
	local canNow, results = UnitManager.CanStartCommand(unit, UnitCommandTypes.UPGRADE, false, true)

	if canNow then
		UnitManager.RequestCommand(unit, UnitCommandTypes.UPGRADE)

		return nil
	end

	return GetUpgradeFailure(playerID, unit, results)
end)
