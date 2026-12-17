-- Envoys, as GetData in CityStates.lua: docs/findings/choices/city-states.md

-- As RealizeEnvoyChangeButtons: met and not at war.
function SentientSystems_GetEnvoyChoices(player)
	local influence = player:GetInfluence()
	local tokens = influence:GetTokensToGive()
	local cityStates = {}

	if not influence:CanGiveInfluence() or tokens <= 0 then
		return nil
	end

	for _, minor in ipairs(PlayerManager.GetAliveMinors()) do
		if influence:CanGiveTokensToPlayer(minor:GetID()) then
			cityStates[#cityStates + 1] = minor:GetID()
		end
	end

	if #cityStates == 0 then
		return nil
	end

	return { tokens = tokens, cityStates = cityStates }
end
