-- An ID for each save: docs/design/core/mod/game.md#checkpoint-id

include("SentientSystemsCore_Common")

-- Events.SaveComplete: docs/findings/lua/save-ids.md#after-a-save
local SAVED = 0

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

-- The game's next save takes it into its file.
function SentientSystems_RenewCheckpoint()
	ExposedMembers.SentientSystems.setCheckpoint(MakeUuid())
end

-- A save that failed leaves its ID for the next one.
function SentientSystems_RenewCheckpointAfterSave(result)
	if result == SAVED then
		SentientSystems_RenewCheckpoint()
	end
end
