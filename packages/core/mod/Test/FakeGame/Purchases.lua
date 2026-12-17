-- Fakes what a city can buy with gold or faith.

return function(env, world, ctx)
	local hashes, indexes, Formation, PlotIndex = ctx.hashes, ctx.indexes, ctx.Formation, ctx.PlotIndex
	local CITY_COMMAND_RESULTS, CITY_OPERATION_RESULTS, CITY_COMMAND_TYPES = env.CityCommandResults, env.CityOperationResults, env.CityCommandTypes
	local AddRow = ctx.AddRow

	for _, data in pairs(world.players or {}) do
		for _, city in ipairs(data.cities or {}) do
			for yieldName, purchases in pairs(city.purchases or {}) do
				for _, kind in ipairs({ { "units", "Units", "UnitType" }, { "buildings", "Buildings", "BuildingType" }, { "districts", "Districts", "DistrictType" } }) do
					for _, option in ipairs(purchases[kind[1]] or {}) do
						AddRow(kind[2], kind[3], option.type)

						local row = env.GameInfo[kind[2]][indexes[option.type]]

						ctx.NextHash(3000000, option.type)
						row.Hash = hashes[option.type]
						row.PurchaseYield = option.faithEnabled and "YIELD_GOLD" or yieldName
						row.OnePerCity = row.OnePerCity ~= false
					end
				end
			end
		end
	end

	-- GameInfo.Yields, by name.
	local YIELD_ROWS = {}

	for name, row in pairs(env.GameInfo.Yields) do
		if type(name) == "string" then
			YIELD_ROWS[name] = row
		end
	end

	ctx.OnCity(function(city, data)

		local function PurchaseOption(yieldIndex, hash, formation)
			for name, row in pairs(YIELD_ROWS) do
				if row.Index == yieldIndex then
					for _, kind in ipairs({ "units", "buildings", "districts" }) do
						for _, option in ipairs(((data.purchases or {})[name] or {})[kind] or {}) do
							if hashes[option.type] == hash then
								return Formation(option, formation)
							end
						end
					end
				end
			end
		end

		city.PurchaseOption = PurchaseOption
		city.tileBlocked = data.tileBlocked == true

		city.GetGold = function()
			return {
				GetPurchaseCost = function(_, yieldIndex, hash, formation)
					return PurchaseOption(yieldIndex, hash, formation).cost
				end,
				GetPlotPurchaseCost = function(_, plotIndex)
					for _, tile in ipairs((data.options or {}).purchasable or {}) do
						if PlotIndex(tile.x, tile.y) == plotIndex then
							return tile.cost or 0
						end
					end

					return 0
				end,
				-- Under YIELD_FAITH with faithEnabled.
				IsUnitFaithPurchaseEnabled = function(_, hash)
					local option = PurchaseOption(YIELD_ROWS.YIELD_FAITH.Index, hash)

					return option ~= nil and option.faithEnabled == true
				end,
				IsBuildingFaithPurchaseEnabled = function(_, hash)
					local option = PurchaseOption(YIELD_ROWS.YIELD_FAITH.Index, hash)

					return option ~= nil and option.faithEnabled == true
				end,
			}
		end
	end)

	-- testOnly asks whether the purchases list the item, as in the game.
	env.CityManager.CanStartCommand = function(city, command, testOnly, params, withResults)
		assert(command == CITY_COMMAND_TYPES.PURCHASE, "no fake for this command")

		-- A tile purchase passes its parameters in place of testOnly.
		if type(testOnly) == "table" then
			assert(testOnly[CITY_COMMAND_TYPES.PARAM_X] ~= nil, "no fake for this call")

			return not city.tileBlocked
		end

		local hash = params[CITY_COMMAND_TYPES.PARAM_UNIT_TYPE] or params[CITY_COMMAND_TYPES.PARAM_BUILDING_TYPE] or params[CITY_COMMAND_TYPES.PARAM_DISTRICT_TYPE]
		local yieldIndex = params[CITY_COMMAND_TYPES.PARAM_YIELD_TYPE]
		local option = city.PurchaseOption(yieldIndex, hash)

		if testOnly then
			return option ~= nil and not option.hidden
		end

		assert(withResults == true, "no fake without results")

		local formationOption = city.PurchaseOption(yieldIndex, hash, params[CITY_COMMAND_TYPES.PARAM_MILITARY_FORMATION_TYPE])

		return formationOption.blocked == nil and formationOption.cantAfford ~= true, {
			[CITY_COMMAND_RESULTS.FAILURE_REASONS] = formationOption.blocked,
			[CITY_OPERATION_RESULTS.CAN_TRAIN_CORPS] = option.corps ~= nil or nil,
			[CITY_OPERATION_RESULTS.CAN_TRAIN_ARMY] = option.army ~= nil or nil,
		}
	end
end
