-- Religion: docs/design/core/mod/actions/religion.md

SentientSystems_Include("SentientSystemsCore_Religion")

-- As the launch bar's pantheon chooser check in LaunchBar.lua.
local function GetPantheonFailure(religion)
	local pantheon = religion:GetPantheon()

	if pantheon >= 0 then
		return "You have a pantheon already, " .. GameInfo.Beliefs[pantheon].BeliefType .. "."
	end

	if not religion:CanCreatePantheon() then
		return "You can't found a pantheon yet. The choices list a pantheon once you can."
	end

	return nil
end

local function FindBeliefRow(typeName, choice)
	local row = type(typeName) == "string" and GameInfo.Beliefs[typeName] or nil

	if row == nil then
		return nil, tostring(typeName) .. " isn't a belief. Use a type from the " .. choice .. " choice."
	end

	return row, nil
end

local function GetTakenBeliefFailure(row, choice)
	if SentientSystems_IsBeliefTaken(Game.GetReligion(), row.Index) then
		return "Another player has " .. row.BeliefType .. " already. Use a type from the " .. choice .. " choice."
	end

	return nil
end

-- As CanSelectBelief in PantheonChooser.lua.
local function GetPantheonBeliefFailure(row)
	if row.BeliefClassType ~= "BELIEF_CLASS_PANTHEON" then
		return row.BeliefType .. " isn't a pantheon belief. Use a type from the pantheon choice."
	end

	return GetTakenBeliefFailure(row, "pantheon")
end

-- As ConfirmPantheon in PantheonChooser.lua.
local function RequestPantheon(playerID, row)
	local parameters = {
		[PlayerOperations.PARAM_BELIEF_TYPE] = row.Hash,
		[PlayerOperations.PARAM_INSERT_MODE] = PlayerOperations.VALUE_EXCLUSIVE,
	}

	UI.RequestPlayerOperation(playerID, PlayerOperations.FOUND_PANTHEON, parameters)
end

local function FoundPantheon(playerID, typeName)
	local failure = GetPantheonFailure(SentientSystems_GetPlayer(playerID):GetReligion())

	if failure ~= nil then
		return failure
	end

	local row

	row, failure = FindBeliefRow(typeName, "pantheon")

	if failure ~= nil then
		return failure
	end

	failure = GetPantheonBeliefFailure(row)

	if failure ~= nil then
		return failure
	end

	RequestPantheon(playerID, row)

	return nil
end

-- As ViewMyReligion in ReligionScreen.lua.
local function GetFoundReligionFailure(player)
	local religion = player:GetReligion()
	local created = religion:GetReligionTypeCreated()

	if created >= 0 then
		return "You have founded " .. GameInfo.Religions[created].ReligionType .. " already."
	end

	if religion:GetPantheon() < 0 then
		return "Found a pantheon first. A religion needs one."
	end

	if SentientSystems_GetBeliefPicks(player) > 0 then
		return nil
	end

	if religion:HasReligiousFoundingUnit() then
		return "Activate your Great Prophet on a Holy Site first, with the found_religion order."
	end

	return "You need a Great Prophet to found a religion."
end

-- As ChooseReligion in ReligionScreen.lua.
local function FindOpenReligionRow(typeName)
	local row = type(typeName) == "string" and GameInfo.Religions[typeName] or nil

	if row == nil or row.Pantheon then
		return nil, tostring(typeName) .. " isn't a religion. Use a type from the religion choice."
	end

	if Game.GetReligion():HasBeenFounded(row.Index) then
		return nil, "Another player has founded " .. typeName .. " already. Use a type from the religion choice."
	end

	return row, nil
end

-- As ChooseReligion and IsReligionNameValid in ReligionScreen.lua.
local function GetReligionName(row, name)
	if not row.RequiresCustomName then
		return nil, name ~= nil and row.ReligionType .. " has a fixed name. Leave out the name." or nil
	end

	if not GameCapabilities.HasCapability("CAPABILITY_RENAME") then
		return Locale.Lookup(row.Name), nil
	end

	if type(name) ~= "string" or name:find("[^ ]") == nil then
		return nil, row.ReligionType .. " needs a name. Give one."
	end

	return name, nil
end

-- The type is -1 before founding, as in PopulateAvailableBeliefs.
local function GetReligionBeliefFailure(row, religionType)
	if row.BeliefClassType == "BELIEF_CLASS_PANTHEON" then
		return row.BeliefType .. " is a pantheon belief. Use a type from the religion choice."
	end

	if Game.GetReligion():IsTooManyForReligion(row.Index, religionType) then
		return "Your religion can't take another " .. row.BeliefClassType .. " belief."
	end

	return GetTakenBeliefFailure(row, "religion")
end

-- As SelectReligionBeliefs and OnBeliefSelected in ReligionScreen.lua.
local function FindFoundingBeliefs(player, beliefs)
	local picks = SentientSystems_GetBeliefPicks(player)

	if type(beliefs) ~= "table" or #beliefs ~= picks then
		return nil, "Pick " .. picks .. " beliefs, as the religion choice's picks says."
	end

	local rows, classes = {}, {}

	for i, typeName in ipairs(beliefs) do
		local row, failure = FindBeliefRow(typeName, "religion")

		failure = failure or GetReligionBeliefFailure(row, -1)

		if failure ~= nil then
			return nil, failure
		end

		if i == 1 and row.BeliefClassType ~= "BELIEF_CLASS_FOLLOWER" then
			return nil, "A new religion's first belief is a follower belief, and " .. row.BeliefType .. " is a " .. row.BeliefClassType .. " belief."
		end

		if classes[row.BeliefClassType] then
			return nil, "Pick one belief of each class. " .. row.BeliefType .. " is a second " .. row.BeliefClassType .. " belief."
		end

		classes[row.BeliefClassType] = true
		rows[i] = row
	end

	return rows, nil
end

-- As ConfirmReligionBeliefs in ReligionScreen.lua.
local function RequestBelief(playerID, row)
	local P = PlayerOperations

	UI.RequestPlayerOperation(playerID, P.ADD_BELIEF, { [P.PARAM_BELIEF_TYPE] = row.Hash, [P.PARAM_INSERT_MODE] = P.VALUE_EXCLUSIVE })
end

-- As ConfirmReligionBeliefs: the religion, then each belief.
local function RequestReligion(playerID, row, name, beliefRows)
	local P = PlayerOperations
	local parameters = {
		[P.PARAM_RELIGION_TYPE] = row.Hash,
		[P.PARAM_RELIGION_CUSTOM_NAME] = name,
		[P.PARAM_INSERT_MODE] = P.VALUE_EXCLUSIVE,
	}

	UI.RequestPlayerOperation(playerID, P.FOUND_RELIGION, parameters)

	for _, belief in ipairs(beliefRows) do
		RequestBelief(playerID, belief)
	end
end

local function FoundReligion(playerID, typeName, beliefs, name)
	local player = SentientSystems_GetPlayer(playerID)
	local failure = GetFoundReligionFailure(player)

	if failure ~= nil then
		return failure
	end

	local row, beliefRows

	row, failure = FindOpenReligionRow(typeName)

	if failure ~= nil then
		return failure
	end

	name, failure = GetReligionName(row, name)

	if failure ~= nil then
		return failure
	end

	beliefRows, failure = FindFoundingBeliefs(player, beliefs)

	if failure ~= nil then
		return failure
	end

	RequestReligion(playerID, row, name, beliefRows)

	return nil
end

-- As ViewMyReligion in ReligionScreen.lua.
local function GetAddBeliefFailure(player)
	if player:GetReligion():GetReligionTypeCreated() < 0 then
		return "You have no religion. Found one with the found religion action first."
	end

	if SentientSystems_GetBeliefPicks(player) <= 0 then
		return "Your religion has no belief to pick. An Apostle's evangelize_belief order earns one."
	end

	return nil
end

local function AddBelief(playerID, typeName)
	local player = SentientSystems_GetPlayer(playerID)
	local failure = GetAddBeliefFailure(player)

	if failure ~= nil then
		return failure
	end

	local row

	row, failure = FindBeliefRow(typeName, "religion")

	if failure ~= nil then
		return failure
	end

	failure = GetReligionBeliefFailure(row, player:GetReligion():GetReligionTypeCreated())

	if failure ~= nil then
		return failure
	end

	RequestBelief(playerID, row)

	return nil
end

function SentientSystems_FoundPantheon(playerID, belief)
	return SentientSystems_RunAction("FoundPantheon", FoundPantheon, playerID, belief)
end

function SentientSystems_FoundReligion(playerID, religion, beliefs, name)
	return SentientSystems_RunAction("FoundReligion", FoundReligion, playerID, religion, beliefs, name)
end

function SentientSystems_AddBelief(playerID, belief)
	return SentientSystems_RunAction("AddBelief", AddBelief, playerID, belief)
end
