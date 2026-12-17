-- Air orders: docs/findings/actions/air-moves.md

local function IsAirUnit(unit)
	return GameInfo.Units[unit:GetUnitType()].Domain == "DOMAIN_AIR"
end

SentientSystems_AddTileOrders({
	rebase = {
		operation = "REBASE",
		verb = "rebase",
		noun = "rebase",
		prep = "to",
		kind = IsAirUnit,
		moves = true,
		none = "The unit has no tile in range to rebase to.",
	},
	deploy = {
		operation = "DEPLOY",
		verb = "deploy",
		noun = "deploy",
		prep = "to",
		kind = IsAirUnit,
		none = "The unit has no tile in range to deploy to.",
	},
})
