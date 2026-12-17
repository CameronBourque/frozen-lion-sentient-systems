-- Rounding helpers: docs/design/core/mod/README.md

function SentientSystems_Round(number, places)
	local scale = 10 ^ (places or 0)

	return math.floor(number * scale + 0.5) / scale
end

-- So a double just under a decimal place, as 10 - 14.3 gives, stays.
local ROUND_DOWN_TOLERANCE = 1e-9

-- As the top bar and the city panel show yields.
function SentientSystems_RoundDown(number, places)
	local scale = 10 ^ places

	return math.floor(number * scale + ROUND_DOWN_TOLERANCE) / scale
end
