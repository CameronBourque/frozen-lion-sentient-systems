-- Fakes the game's modifiers, one for each entry of world.bans.

return function(env, world)
	local bans = world.bans or {}

	env.GameInfo.Modifiers = env.GameInfo.Modifiers or {}
	env.GameInfo.DynamicModifiers = {}

	for i, ban in ipairs(bans) do
		env.GameInfo.Modifiers["BAN_" .. i] = { ModifierType = "BAN_TYPE_" .. i }
		env.GameInfo.DynamicModifiers["BAN_TYPE_" .. i] = { EffectType = ban.effect }
	end

	env.GameEffects = {
		GetModifiers = function()
			local ids = {}

			for i in ipairs(bans) do
				ids[i] = i
			end

			return ids
		end,
		GetModifierDefinition = function(id)
			return { Id = "BAN_" .. id, Arguments = bans[id].arguments }
		end,
		GetModifierActive = function(id)
			return bans[id].inactive ~= true
		end,
		GetModifierOwner = function(id)
			return id
		end,
		GetObjectsPlayerId = function(ownerID)
			return bans[ownerID].player
		end,
	}
end
