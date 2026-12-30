-- Fakes living, major, and minor players, what each sees, and the turn.

return function(env, world, ctx)
	local PlotIndex = ctx.PlotIndex

	ctx.Callable(env.GameInfo.LeaderTraits)

	local function Living(isWanted)
		local living = {}

		for id = 0, 63 do
			if env.Players[id] ~= nil and isWanted(world.players[id]) then
				living[#living + 1] = id
			end
		end

		return living
	end

	local function Major(data)
		return data.minor == nil
	end

	local function Minor(data)
		return data.minor ~= nil
	end

	local function Of(ids)
		local list = {}

		for i, id in ipairs(ids) do
			list[i] = env.Players[id]
		end

		return list
	end

	env.Game.IsAllowStrategicCommands = function(playerID)
		return (world.players or {})[playerID].noStrategicCommands ~= true
	end

	-- As Game.GetPlayers({ Major = true }) lists them.
	env.Game.GetPlayers = function(filter)
		if filter == nil then
			return Of(Living(function()
				return true
			end))
		end

		assert(filter.Major == true, "no fake for this filter")

		return Of(Living(Major))
	end

	env.Game.GetCurrentGameTurn = function()
		return world.turn or 1
	end

	local revealedBy, visibleTo = {}, {}

	local function IsIn(tiles, indexOrX, y)
		return tiles[y and PlotIndex(indexOrX, y) or indexOrX] == true
	end

	-- What the gameplay script shares, right for every player.
	env.ExposedMembers = {
		SentientSystems = {
			isRevealed = function(playerID, ...)
				return IsIn(revealedBy[playerID], ...)
			end,
			isVisible = function(playerID, ...)
				return IsIn(visibleTo[playerID], ...)
			end,
		},
	}

	env.Game.GetLocalPlayer = function()
		return world.localPlayer or 0
	end

	-- The living players, in ID order, as the game lists them.
	env.PlayerManager = {
		GetAlive = function()
			local alive = {}

			for id = 0, 63 do
				alive[#alive + 1] = env.Players[id]
			end

			return alive
		end,
		-- The IDs of the living players without data.minor, in ID order.
		GetAliveMajorIDs = function()
			return Living(Major)
		end,
		-- The living players without data.minor, in ID order.
		GetAliveMajors = function()
			return Of(Living(Major))
		end,
		GetAliveMinors = function()
			return Of(Living(Minor))
		end,
	}

	ctx.OnPlayer(function(player, data, id)
		function player.IsFreeCities()
			return data.freeCities == true
		end

		local minor = data.minor or {}

		env.PlayerConfigurations[id] = {
			GetCivilizationShortDescription = function()
				return minor.name
			end,
			GetLeaderTypeName = function()
				return minor.leader
			end,
			GetCivilizationLevelTypeID = function()
				return data.minor and 1 or 0
			end,
			GetPlayerName = function()
				return data.playerName or ("LOC_LEADER_" .. id .. "_NAME")
			end,
			GetNickName = function()
				return data.nickName or ""
			end,
			GetLeaderName = function()
				return "LOC_LEADER_" .. id .. "_NAME"
			end,
		}

		if minor.leader ~= nil then
			env.GameInfo.Leaders[minor.leader] = { LeaderType = minor.leader, InheritFrom = minor.inherit }
		end

		for i, description in ipairs(minor.traits or {}) do
			local traitType = minor.leader .. "_TRAIT_" .. i

			table.insert(env.GameInfo.LeaderTraits, { LeaderType = minor.leader, TraitType = traitType })
			env.GameInfo.Traits[traitType] = { TraitType = traitType, Description = description }
		end

		-- A visible plot is revealed too.
		local revealed, visible = {}, {}

		for _, position in ipairs(data.revealed or {}) do
			revealed[PlotIndex(position[1], position[2])] = true
		end

		for _, position in ipairs(data.visible or {}) do
			revealed[PlotIndex(position[1], position[2])] = true
			visible[PlotIndex(position[1], position[2])] = true
		end

		revealedBy[id], visibleTo[id] = revealed, visible

		-- No tile calls: docs/findings/tuner/agent-reads.md#visibility
		env.PlayersVisibility[id] = {
			IsUnitVisible = function(_, unit)
				local canHide = unit:HasHiddenVisibility() or env.GameInfo.Units[unit:GetUnitType()].Spy

				assert(canHide, "stale for a unit that can't hide")

				return not unit.hidden
			end,
		}
	end)
end
