-- Fakes reward sub-types and DB.MakeHash.

return function(env, world, ctx)
	env.GameInfo.GoodyHutSubTypes = ctx.Callable(world.goodyHutSubTypes or {})
	env.DB = env.DB or {}
	env.DB.MakeHash = function(name)
		return "hash of " .. name
	end
end
