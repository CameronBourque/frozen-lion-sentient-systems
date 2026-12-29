-- The mod's save folder: docs/design/agents/slot-type/game-modes.md#saves

local FOLDER = "/Sentient Systems/Local"

-- The mod's folder sits beside the game's own Single folder.
function SentientSystems_GetSaveFolder()
	local single = UI.GetSaveLocationPath(SaveLocations.LOCAL_STORAGE, SaveTypes.SINGLE_PLAYER, SaveLocationOptions.NO_OPTIONS)
	local saves = single and single:match("^(.+)/[^/]+/?$")

	if not saves then
		print("SentientSystemsAgents found no save folder, so saves go to the game's own")

		return nil
	end

	return saves .. FOLDER
end
