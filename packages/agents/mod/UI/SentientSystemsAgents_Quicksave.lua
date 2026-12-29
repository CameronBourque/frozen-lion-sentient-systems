-- Copies quicksaves: docs/design/agents/slot-type/game-modes.md#saves

include("SentientSystemsCore_Common")
include("SentientSystemsAgents_SaveFolder")

local NAME = "quicksave"

local folder = SentientSystems_GetSaveFolder()

-- Not a quicksave itself, or it would save again without end.
local function CopyQuicksave(_, saveType, options)
	if options == SaveLocationOptions.QUICKSAVE then
		SentientSystems_SaveToFolder(folder, NAME, saveType)
	end
end

if folder then
	Events.SaveComplete.Add(SentientSystems_CatchErrors("CopyQuicksave", CopyQuicksave))
end
