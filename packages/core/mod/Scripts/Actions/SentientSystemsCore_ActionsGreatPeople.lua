-- Great people: docs/design/core/mod/actions/great-people.md

SentientSystems_Include("SentientSystemsCore_GreatPeople")

-- As AddRecruit, OnRecruitButtonClick, and OnRejectButtonClick.
local CLAIMS = {
	recruit = {
		name = "recruit",
		capability = "CAPABILITY_GREAT_PEOPLE_CAN_RECRUIT",
		can = function(greatPeople, playerID, individual)
			return greatPeople:CanRecruitPerson(playerID, individual)
		end,
		operation = "RECRUIT_GREAT_PERSON",
	},
	pass = {
		name = "pass",
		capability = "CAPABILITY_GREAT_PEOPLE_CAN_REJECT",
		can = function(greatPeople, playerID, individual)
			return greatPeople:CanRejectPerson(playerID, individual)
		end,
		operation = "REJECT_GREAT_PERSON",
	},
}

-- As PopulateData in GreatPeoplePopup.lua.
local function FindOffer(greatPeople, typeName)
	local row = type(typeName) == "string" and GameInfo.GreatPersonIndividuals[typeName] or nil

	if row == nil then
		return nil, tostring(typeName) .. " isn't a great person. Use a type from the great people state."
	end

	for _, entry in ipairs(greatPeople:GetTimeline()) do
		if entry.Individual == row.Index then
			return entry, nil
		end
	end

	return nil, typeName .. " isn't on offer. Use a type from the great people state."
end

-- As GetEarnConditionsText.
local function GetCantEarnFailure(greatPeople, playerID, entry)
	local text = SentientSystems_CleanText(greatPeople:GetEarnConditionsText(playerID, entry.Individual))

	if text == nil then
		return nil
	end

	return "You can't claim " .. GameInfo.GreatPersonIndividuals[entry.Individual].GreatPersonIndividualType .. ". " .. text
end

local function GetClaimFailure(claim, greatPeople, playerID, entry)
	if not GameCapabilities.HasCapability(claim.capability) then
		return "This game doesn't let players " .. claim.name .. " great people."
	end

	if claim.can(greatPeople, playerID, entry.Individual) then
		return nil
	end

	local typeName = GameInfo.GreatPersonIndividuals[entry.Individual].GreatPersonIndividualType
	local points = SentientSystems_GetPlayer(playerID):GetGreatPeoplePoints():GetPointsTotal(entry.Class)

	return GetCantEarnFailure(greatPeople, playerID, entry)
		or "You can't " .. claim.name .. " " .. typeName .. " yet. It costs " .. entry.Cost .. " points, and you have " .. math.floor(points) .. "."
end

local function ClaimGreatPerson(playerID, claimName, typeName)
	local claim = CLAIMS[claimName]
	local greatPeople = Game.GetGreatPeople()
	local entry, failure = FindOffer(greatPeople, typeName)

	if failure ~= nil then
		return failure
	end

	failure = GetClaimFailure(claim, greatPeople, playerID, entry)

	if failure ~= nil then
		return failure
	end

	UI.RequestPlayerOperation(playerID, PlayerOperations[claim.operation], { [PlayerOperations.PARAM_GREAT_PERSON_INDIVIDUAL_TYPE] = entry.Individual })

	return nil
end

local function FindPatronageYield(key)
	for _, entry in ipairs(SENTIENTSYSTEMS_PATRONAGE) do
		if entry.key == key then
			return entry, nil
		end
	end

	return nil, "Patronize with gold or faith, not " .. tostring(key) .. "."
end

-- Only while neither recruit nor pass is possible, and not in session.
local function GetPatronageFailure(greatPeople, playerID, entry, yield)
	local typeName = GameInfo.GreatPersonIndividuals[entry.Individual].GreatPersonIndividualType

	if greatPeople:CanRecruitPerson(playerID, entry.Individual) or greatPeople:CanRejectPerson(playerID, entry.Individual) then
		return "You have the points for " .. typeName .. ", so recruit or pass them instead."
	end

	local patronage = SentientSystems_GetPatronage(greatPeople, playerID, entry.Individual)
	local option = patronage and patronage[yield.key]

	if option == nil then
		return GetCantEarnFailure(greatPeople, playerID, entry) or "The game offers no patronage of " .. typeName .. " with " .. yield.key .. "."
	end

	if SentientSystems_IsPatronageClosed() then
		return "The World Congress is in session. Patronize after it ends."
	end

	if not option.can then
		return "You can't afford " .. typeName .. " with " .. yield.key .. ". It costs " .. option.cost .. "."
	end

	return nil
end

local function PatronizeGreatPerson(playerID, typeName, key)
	local greatPeople = Game.GetGreatPeople()
	local entry, failure = FindOffer(greatPeople, typeName)

	if failure ~= nil then
		return failure
	end

	local yield

	yield, failure = FindPatronageYield(key)

	if failure ~= nil then
		return failure
	end

	failure = GetPatronageFailure(greatPeople, playerID, entry, yield)

	if failure ~= nil then
		return failure
	end

	local parameters = {
		[PlayerOperations.PARAM_GREAT_PERSON_INDIVIDUAL_TYPE] = entry.Individual,
		[PlayerOperations.PARAM_YIELD_TYPE] = YieldTypes[yield.yield],
	}

	UI.RequestPlayerOperation(playerID, PlayerOperations.PATRONIZE_GREAT_PERSON, parameters)

	return nil
end

function SentientSystems_RecruitGreatPerson(playerID, greatPerson)
	return SentientSystems_RunAction("RecruitGreatPerson", ClaimGreatPerson, playerID, "recruit", greatPerson)
end

function SentientSystems_PassGreatPerson(playerID, greatPerson)
	return SentientSystems_RunAction("PassGreatPerson", ClaimGreatPerson, playerID, "pass", greatPerson)
end

function SentientSystems_PatronizeGreatPerson(playerID, greatPerson, yield)
	return SentientSystems_RunAction("PatronizeGreatPerson", PatronizeGreatPerson, playerID, greatPerson, yield)
end
