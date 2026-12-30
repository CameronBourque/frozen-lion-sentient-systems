-- Fakes moves and queued destinations, kept in env.requests.

return function(env, world, ctx)
	local PlotIndex, MAP_WIDTH = ctx.PlotIndex, ctx.MAP_WIDTH

	env.requests = {}
	env.UnitOperationTypes = { MOVE_TO = 1, PARAM_X = 2, PARAM_Y = 3, PARAM_MODIFIERS = 4 }
	env.UnitOperationMoveModifiers = { NONE = 0, ATTACK = 1, MOVE_IGNORE_UNEXPLORED_DESTINATION = 2 }
	env.Map.IsPlot = function(x, y)
		return x >= 0 and x < MAP_WIDTH and y >= 0 and y < MAP_WIDTH
	end

	for _, data in pairs(world.players or {}) do
		for _, unit in ipairs(data.units or {}) do
			ctx.AddRow("Units", "UnitType", unit.type)
			env.GameInfo.Units[ctx.indexes[unit.type]].Domain = unit.domain or "DOMAIN_LAND"
		end
	end

	env.UnitManager.GetUnit = function(playerID, unitID)
		return env.Players[playerID] and env.Players[playerID]:GetUnits():FindID(unitID)
	end

	-- noPath returns nothing, as the game sometimes does.
	env.UnitManager.GetMoveToPathEx = function(unit, plotIndex)
		if unit.noPath then
			return nil
		end

		for _, tile in ipairs(unit.paths) do
			if PlotIndex(tile.x, tile.y) == plotIndex then
				return { plots = { plotIndex }, turns = { 1 } }
			end
		end

		return { plots = {}, turns = {} }
	end

	env.UnitCommandTypes.CANCEL = 150

	env.UnitManager.GetQueuedDestination = function(unit)
		return unit.destination and PlotIndex(unit.destination.x, unit.destination.y)
	end

	env.UnitManager.CanStartOperation = function(unit)
		return not unit.blocked
	end

	env.UnitManager.RequestOperation = function(unit, operation, parameters)
		env.requests[#env.requests + 1] = { unit = unit.GetID(), operation = operation, parameters = parameters }
	end

	local function HasFound(playerID, unit)
		for _, id in ipairs(unit.foundBy) do
			if id == playerID then
				return true
			end
		end

		return not unit:HasHiddenVisibility()
	end

	env.CombatManager = {
		-- The strongest unit that the attacker's owner sees on the tile.
		GetBestDefender = function(attacker, x, y)
			local row = attacker.GetUnitType and env.GameInfo.Units[attacker:GetUnitType()] or {}
			local best

			if row.Spy or row.MakeTradeRoute then
				return nil
			end

			for id, player in pairs(env.Players) do
				for _, unit in player:GetUnits():Members() do
					local isThere = id ~= attacker:GetOwner() and unit:GetX() == x and unit:GetY() == y

					if isThere and HasFound(attacker:GetOwner(), unit) and (best == nil or unit.combat > best.combat) then
						best = unit
					end
				end
			end

			if best ~= nil then
				return best:GetOwner(), best:GetID()
			end
		end,
		IsAttackChangeWarState = function(unit, x, y)
			for _, tile in ipairs(unit.startsWar) do
				if tile.x == x and tile.y == y then
					return { tile.player }
				end
			end

			return {}
		end,
	}

	ctx.OnUnit(function(unit, data)
		unit.paths = data.paths or {}
		unit.blocked = data.blocked == true
		unit.noPath = data.noPath == true
		unit.destination = data.destination
		unit.startsWar = data.startsWar or {}

		function unit.GetComponentID()
			return unit
		end
	end)
end
