-- Number helpers that the state and the choices share.

-- Returns the number rounded half up to a number of decimal places, or to a
-- whole number when places is left out.
function SentientSystems_Round(number, places)
	local scale = 10 ^ (places or 0)

	return math.floor(number * scale + 0.5) / scale
end

-- A tolerance for rounding down, so a double just under a decimal place, which
-- 10 - 14.3 gives, isn't taken down a whole step.
local ROUND_DOWN_TOLERANCE = 1e-9

-- Returns the number rounded down to a number of decimal places, as the top
-- bar and the city panel show yields.
function SentientSystems_RoundDown(number, places)
	local scale = 10 ^ places

	return math.floor(number * scale + ROUND_DOWN_TOLERANCE) / scale
end
