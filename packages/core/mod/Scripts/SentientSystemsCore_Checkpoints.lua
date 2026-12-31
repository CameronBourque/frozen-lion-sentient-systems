-- An ID for each save and win: docs/design/core/mod/game.md#checkpoint-id

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")

-- Events.SaveComplete: docs/findings/lua/save-ids.md#after-a-save
local SAVED = 0

-- Beside the game's own Single folder: docs/design/memory.md#snapshots
local SNAPSHOTS = "/Sentient Systems/Memory"

local function RandomBits(count)
	return math.random(0, 2 ^ count - 1)
end

-- Version 8 is a UUID of one's own: docs/findings/lua/save-ids.md
local function MakeUuid()
	return string.format(
		"%08x-%04x-8%03x-%04x-%04x%04x%04x",
		os.time(), RandomBits(16), RandomBits(12), 0x8000 + RandomBits(14), RandomBits(16), RandomBits(16), RandomBits(16)
	)
end

-- For a bridge that wasn't connected at the load, the saves, or the wins.
local loadedID
local usedIDs = {}

-- The game's next save takes the new one. Returns both.
local function Renew()
	local shared = ExposedMembers.SentientSystems
	local previous = shared.getCheckpoint()
	local id = MakeUuid()

	shared.setCheckpoint(id)

	return previous, id
end

function SentientSystems_StartCheckpoints()
	loadedID = Renew()
end

-- Returns the used ID and the next one. None is used after a failed write.
function SentientSystems_UseCheckpoint()
	local used, id = Renew()

	if used ~= nil then
		usedIDs[#usedIDs + 1] = used
	end

	return used, id
end

-- A save that failed leaves its ID for the next one.
function SentientSystems_RenewCheckpointAfterSave(result)
	if result ~= SAVED then
		return
	end

	local saved, id = SentientSystems_UseCheckpoint()

	if saved ~= nil then
		SentientSystems_Print("GAME_SAVED", saved, id)
	end
end

-- Only the loaded ID or one since: a load can come before the bridge's call.
function SentientSystems_KeepSnapshot(id)
	local isOwn = id == loadedID

	for _, used in ipairs(usedIDs) do
		isOwn = isOwn or used == id
	end

	if isOwn then
		ExposedMembers.SentientSystems.setSnapshot(id)
	end
end

-- None when the game gives no path, so the bridge uses a folder of its own.
local function GetSnapshotFolder()
	local single = UI.GetSaveLocationPath(SaveLocations.LOCAL_STORAGE, SaveTypes.SINGLE_PLAYER, SaveLocationOptions.NO_OPTIONS)
	local saves = single and single:match("^(.+)/[^/]+/?$")

	return saves and saves .. SNAPSHOTS
end

function SentientSystems_GetCheckpoints()
	return SentientSystems_EncodeJson({
		loaded = loadedID,
		saves = usedIDs,
		next = ExposedMembers.SentientSystems.getCheckpoint(),
		snapshot = ExposedMembers.SentientSystems.getSnapshot(),
		folder = GetSnapshotFolder(),
	})
end
