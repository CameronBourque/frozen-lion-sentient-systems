-- Fakes the Power tab; without power set, GetPower returns nil.

return function(_, _, ctx)
	-- One table per source, with the source's text as its only key.
	local function Lines(sources)
		local lines = {}

		for i, source in ipairs(sources or {}) do
			lines[i] = { [source.name] = source.power }
		end

		return lines
	end

	ctx.OnCity(function(city, data)
		local power = data.power

		function city.GetPower()
			if power == nil then
				return nil
			end

			return {
				GetFreePower = function()
					return power.free or 0
				end,
				GetTemporaryPower = function()
					return power.temporary or 0
				end,
				GetRequiredPower = function()
					return power.required or 0
				end,
				IsFullyPowered = function()
					return power.powered ~= false
				end,
				IsFullyPoweredByActiveProject = function()
					return power.project == true
				end,
				GetFreePowerSources = function()
					return Lines(power.freeSources)
				end,
				GetTemporaryPowerSources = function()
					return Lines(power.temporarySources)
				end,
				GetRequiredPowerSources = function()
					return Lines(power.requiredSources)
				end,
				GetGeneratedPowerSources = function()
					return Lines(power.generatedSources)
				end,
			}
		end
	end)
end
