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

function SentientSystems_GetAutosaveFolder(folder)
	return folder .. "/auto"
end

function SentientSystems_SaveToFolder(folder, name, saveType)
	return Network.SaveGame({
		Name = name,
		Path = folder .. "/" .. name,
		Location = SaveLocations.LOCAL_STORAGE,
		Type = saveType,
		IsAutosave = false,
		IsQuicksave = false,
	})
end

-- For a script that includes the game's save or load screen.
function SentientSystems_UseSaveFolder(folder)
	local ShowGameScreen = OnShow

	function InitializeDirectoryBrowsing()
		g_CurrentDirectoryPath = folder
		g_CurrentDirectorySegments = {}
		g_DontUpdateFileName = false
	end

	-- A cloud save has no folder: docs/findings/lua/save-screens.md
	function OnShow()
		ShowGameScreen()
		Controls.CloudCheck:SetDisabled(true)
	end

	ContextPtr:SetShowHandler(OnShow)
end
