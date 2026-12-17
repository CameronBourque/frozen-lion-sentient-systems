-- Great works: docs/design/core/mod/actions/great-works.md

SentientSystems_Include("SentientSystemsCore_GreatWorks")

local function FindSlot(slots, cityID, buildingType, slot)
	for _, entry in ipairs(slots) do
		if entry.city.id == cityID and entry.building == buildingType and entry.slot == slot then
			return entry
		end
	end

	return nil
end

local function MoveGreatWork(playerID, workIndex, cityID, buildingType, slot)
	local slots = SentientSystems_GetAllGreatWorkSlots(SentientSystems_GetPlayer(playerID))
	local source = SentientSystems_FindGreatWork(slots, workIndex)
	local destination = FindSlot(slots, cityID, buildingType, slot)
	local failure = SentientSystems_GetGreatWorkMoveFailure(source, destination, { work = workIndex, city = cityID, building = buildingType, slot = slot })

	if failure ~= nil then
		return failure
	end

	-- As MoveGreatWork: both slots' cities and buildings, and the slot.
	UI.RequestPlayerOperation(playerID, PlayerOperations.MOVE_GREAT_WORK, {
		[PlayerOperations.PARAM_PLAYER_ONE] = playerID,
		[PlayerOperations.PARAM_CITY_SRC] = source.city.id,
		[PlayerOperations.PARAM_CITY_DEST] = destination.city.id,
		[PlayerOperations.PARAM_BUILDING_SRC] = GameInfo.Buildings[source.building].Index,
		[PlayerOperations.PARAM_BUILDING_DEST] = GameInfo.Buildings[destination.building].Index,
		[PlayerOperations.PARAM_GREAT_WORK_INDEX] = workIndex,
		[PlayerOperations.PARAM_SLOT] = destination.slot,
	})

	return nil
end

-- A filled slot swaps the two works.
function SentientSystems_MoveGreatWork(playerID, workIndex, city, building, slot)
	return SentientSystems_RunAction("MoveGreatWork", MoveGreatWork, playerID, workIndex, city, building, slot)
end
