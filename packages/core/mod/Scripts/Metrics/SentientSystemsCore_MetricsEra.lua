-- The era metrics: the era, a player's era score and age, and the scores the
-- next ages need. Shape: bridge/src/metrics/era.ts.

SentientSystems_Include("SentientSystemsCore_Eras")

-- Returns the player's era metrics, or nil without Rise and Fall, whose game
-- has no ages. Follows SentientSystems_GetEraState, and leaves out the
-- thresholds in the final era and the normal one in the Dramatic Ages mode, as
-- Refresh in EraProgressPanel.lua hides them.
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
