-- Fakes balances and whether each can afford an item.

return function(env, world, ctx)
	local yields = env.GameInfo.Yields

	ctx.OnPlayer(function(player, data)
		-- Can afford unless the purchase option has cantAfford.
		local function Store(yieldIndex)
			return {
				CanAfford = function(_, cityID, hash, formation)
					local option = player.GetCities():FindID(cityID).PurchaseOption(yieldIndex, hash, formation)

					return option == nil or option.cantAfford ~= true
				end,
			}
		end

		function player.GetTreasury()
			local treasury = Store(yields.YIELD_GOLD.Index)

			function treasury.GetGoldBalance()
				return data.gold or 0
			end

			return treasury
		end

		function player.GetReligion()
			local religion = Store(yields.YIELD_FAITH.Index)

			function religion.GetFaithBalance()
				return data.faith or 0
			end

			return religion
		end
	end)
end
