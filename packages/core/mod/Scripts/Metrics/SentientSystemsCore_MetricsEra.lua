-- Era metrics: docs/design/evaluation/metrics-line.md

SentientSystems_Include("SentientSystemsCore_Eras")

-- Hides thresholds as Refresh in EraProgressPanel.lua does.
function SentientSystems_GetEraMetrics(player)
	local eras = Game.GetEras()

	if eras.GetPlayerDarkAgeThreshold == nil then
		return nil
	end

	local playerID = player:GetID()
	local metrics = {
		type = GameInfo.Eras[eras:GetCurrentEra()].EraType,
		score = eras:GetPlayerCurrentScore(playerID),
		age = SentientSystems_GetAge(eras, playerID),
	}

	if eras:GetCurrentEra() ~= eras:GetFinalEra() then
		local dramatic = GameCapabilities.HasCapability("CAPABILITY_DRAMATICAGES")

		metrics.thresholds = {
			normal = not dramatic and eras:GetPlayerDarkAgeThreshold(playerID) or nil,
			golden = eras:GetPlayerGoldenAgeThreshold(playerID),
		}
	end

	return metrics
end
