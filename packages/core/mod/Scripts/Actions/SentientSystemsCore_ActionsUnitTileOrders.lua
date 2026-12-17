-- Tile orders runner: docs/design/core/mod/actions/units.md

-- marked lists only the tiles marked as targets, as the range display.
local function GetTiles(unit, order)
	local targets, indexes

	if order.operation ~= nil then
		targets = UnitManager.GetOperationTargets(unit, UnitOperationTypes[order.operation])
		indexes = targets and targets[UnitOperationResults.PLOTS] or {}
	else
		targets = UnitManager.GetCommandTargets(unit, UnitCommandTypes[order.command])
		indexes = targets and targets[UnitCommandResults.PLOTS] or {}
	end

	local tiles = {}

	for i, index in ipairs(indexes) do
		if not order.marked or targets[CityCommandResults.MODIFIERS][i] == CityCommandResults.MODIFIER_IS_TARGET then
			local plot = Map.GetPlotByIndex(index)

			tiles[#tiles + 1] = SentientSystems_GetPosition(plot)
		end
	end

	return tiles
end

-- The UI checks with the tile, which a command takes as third argument.
local function Start(unit, order, x, y)
	if order.operation ~= nil then
		local parameters = SentientSystems_GetTileParams(UnitOperationTypes, x, y)
		local hash = UnitOperationTypes[order.operation]

		if not UnitManager.CanStartOperation(unit, hash, nil, parameters) then
			return false
		end

		UnitManager.RequestOperation(unit, hash, parameters)

		return true
	end

	local parameters = SentientSystems_GetTileParams(UnitCommandTypes, x, y)
	local command = UnitCommandTypes[order.command]

	if not UnitManager.CanStartCommand(unit, command, parameters) then
		return false
	end

	UnitManager.RequestCommand(unit, command, parameters)

	return true
end

local function GetNotListedReason(unit, order, tiles)
	local ux, uy = unit:GetX(), unit:GetY()

	table.sort(tiles, function(a, b)
		return Map.GetPlotDistance(ux, uy, a.x, a.y) < Map.GetPlotDistance(ux, uy, b.x, b.y)
	end)

	return "That tile isn't one the unit can " .. order.verb .. " " .. order.prep .. ". The nearest that are " .. SentientSystems_ListTiles(tiles) .. "."
end

-- The game gives no reasons, so kind, moves, and tiles are checked.
local function Run(unit, order, x, y)
	local offMap = SentientSystems_GetOffMapFailure(x, y)

	if offMap ~= nil then
		return offMap
	end

	if order.kind ~= nil and not order.kind(unit) then
		return "This kind of unit can't " .. order.verb .. "."
	end

	if order.moves and unit:GetMovesRemaining() <= 0 then
		return "The unit has no moves left."
	end

	local tiles = GetTiles(unit, order)

	if #tiles == 0 then
		return order.none
	end

	for _, tile in ipairs(tiles) do
		if tile.x == x and tile.y == y then
			if Start(unit, order, x, y) then
				return nil
			end

			return "The game won't start that " .. order.noun .. "."
		end
	end

	return GetNotListedReason(unit, order, tiles)
end

-- none is the reason when the game lists no tile.
function SentientSystems_AddTileOrders(orders)
	for action, order in pairs(orders) do
		SentientSystems_AddUnitAction(action, function(_, unit, x, y)
			return Run(unit, order, x, y)
		end)
	end
end
