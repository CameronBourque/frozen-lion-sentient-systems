-- Religion, as ReligionScreen.lua: docs/findings/choices/religion.md

SentientSystems_Include("SentientSystemsCore_Religion")

-- LaunchBar.lua opens the chooser only when a pantheon can be founded.
function SentientSystems_GetPantheonChoices(player)
	local religion = player:GetReligion()

	if religion:GetPantheon() >= 0 or not religion:CanCreatePantheon() then
		return nil
	end

	local gameReligion = Game.GetReligion()
	local beliefs = {}

	for row in GameInfo.Beliefs() do
		if row.BeliefClassType == "BELIEF_CLASS_PANTHEON" and not SentientSystems_IsBeliefTaken(gameReligion, row.Index) then
			beliefs[#beliefs + 1] = { type = row.BeliefType, description = SentientSystems_LookupText(row.Description) }
		end
	end

	return { beliefs = beliefs }
end

-- As ChooseReligion in ReligionScreen.lua.
local function GetReligionOptions()
	local gameReligion = Game.GetReligion()
	local canRename = GameCapabilities.HasCapability("CAPABILITY_RENAME")
	local religions = {}

	for row in GameInfo.Religions() do
		if not row.Pantheon and not gameReligion:HasBeenFounded(row.Index) then
			religions[#religions + 1] = { type = row.ReligionType, customName = (row.RequiresCustomName and canRename) or nil }
		end
	end

	return religions
end

-- As PopulateAvailableBeliefs in ReligionScreen.lua.
local function GetBeliefOptions(religionType)
	local gameReligion = Game.GetReligion()
	local rows = {}

	for row in GameInfo.Beliefs() do
		if row.BeliefClassType ~= "BELIEF_CLASS_PANTHEON"
			and not SentientSystems_IsBeliefTaken(gameReligion, row.Index)
			and not gameReligion:IsTooManyForReligion(row.Index, religionType)
		then
			rows[#rows + 1] = row
		end
	end

	-- No order within a class, so the game's order breaks ties.
	table.sort(rows, function(a, b)
		if a.BeliefClassType ~= b.BeliefClassType then
			return a.BeliefClassType > b.BeliefClassType
		end

		return a.Index < b.Index
	end)

	local beliefs = {}

	for i, row in ipairs(rows) do
		beliefs[i] = { type = row.BeliefType, class = row.BeliefClassType, description = SentientSystems_LookupText(row.Description) }
	end

	return beliefs
end

-- As ViewMyReligion and OnBeliefSelected.
function SentientSystems_GetReligionChoices(player)
	local religion = player:GetReligion()
	local picks = SentientSystems_GetBeliefPicks(player)
	local religionType = religion:GetReligionTypeCreated()

	if religion:GetPantheon() < 0 or picks <= 0 then
		return nil
	end

	return {
		religions = religionType < 0 and GetReligionOptions() or nil,
		picks = picks,
		beliefs = GetBeliefOptions(religionType),
	}
end
