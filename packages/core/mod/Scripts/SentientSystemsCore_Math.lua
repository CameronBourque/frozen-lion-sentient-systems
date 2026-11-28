-- Number helpers that the state and the choices share.

-- Returns the number rounded half up to a number of decimal places, or to a
-- whole number when places is left out.
function SentientSystems_Round(number, places)
	local scale = 10 ^ (places or 0)

	return math.floor(number * scale + 0.5) / scale
end

-- Returns the number rounded down to a number of decimal places, as the top
-- bar and the city panel show yields.
function SentientSystems_RoundDown(number, places)
	local scale = 10 ^ places

	return math.floor(number * scale) / scale
end
