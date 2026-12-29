-- Copies quicksaves: docs/design/agents/slot-type/game-modes.md#saves

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_SaveFolder")

local NAME = "quicksave"

local folder = SentientSystems_GetSaveFolder()

-- Not a quicksave itself, or it would save again without end.
local function CopyQuicksave(_, saveType, options)
	if options ~= SaveLocationOptions.QUICKSAVE then
		return
	end

	Network.SaveGame({
		Name = NAME,
		Path = folder .. "/" .. NAME,
		Location = SaveLocations.LOCAL_STORAGE,
		Type = saveType,
		IsAutosave = false,
		IsQuicksave = false,
	})
end

if folder then
	Events.SaveComplete.Add(SentientSystems_CatchErrors("CopyQuicksave", CopyQuicksave))
end
