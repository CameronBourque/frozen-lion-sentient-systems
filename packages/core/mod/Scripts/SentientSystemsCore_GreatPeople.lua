-- Great people rules: docs/findings/choices/great-people.md

include("SentientSystemsCore_Common")

-- The game gives this to a great person the player can't earn.
local MAX_PATRONAGE_COST = 1000000

SENTIENTSYSTEMS_PATRONAGE = {
	{ key = "gold", yield = "GOLD", capability = "CAPABILITY_GREAT_PEOPLE_RECRUIT_WITH_GOLD" },
	{ key = "faith", yield = "FAITH", capability = "CAPABILITY_GREAT_PEOPLE_RECRUIT_WITH_FAITH" },
}

-- As IsReadOnly in GreatPeoplePopup_Expansion2.lua.
function SentientSystems_IsPatronageClosed()
	return SentientSystems_HasExpansion2() and Game.GetWorldCongress():IsInSession()
end

-- As AddRecruit in GreatPeoplePopup.lua.
function SentientSystems_GetPatronage(greatPeople, playerID, individual)
	if greatPeople:CanRecruitPerson(playerID, individual) or greatPeople:CanRejectPerson(playerID, individual) then
		return nil
	end

	local closed = SentientSystems_IsPatronageClosed()
	local patronage

	for _, entry in ipairs(SENTIENTSYSTEMS_PATRONAGE) do
		local yield = YieldTypes[entry.yield]
		local cost = greatPeople:GetPatronizeCost(playerID, individual, yield)

		if GameCapabilities.HasCapability(entry.capability) and cost < MAX_PATRONAGE_COST then
			patronage = patronage or {}
			patronage[entry.key] = { cost = cost, can = greatPeople:CanPatronizePerson(playerID, individual, yield) and not closed }
		end
	end

	return patronage
end
