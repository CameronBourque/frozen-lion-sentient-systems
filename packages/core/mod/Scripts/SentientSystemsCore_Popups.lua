-- Popups: docs/design/core/mod/README.md#popups

SENTIENTSYSTEMS_POPUPS = {
	-- Locks the event queue: docs/findings/actions/popups.md
	{ name = "WonderBuiltPopup", closeButton = "Close" },
	-- Fly-around: docs/findings/actions/popups.md#natural-wonder-popup
	{ name = "NaturalWonderPopup", closeButton = "Close", stopsCamera = true },
	-- Locks the queue: docs/findings/actions/popups.md#natural-disaster-popup
	{ name = "NaturalDisasterPopup", closeButton = "Close" },
	-- Heroes and Legends mode.
	{ name = "HeroesPopup" },
	-- Secret Societies mode.
	{ name = "SecretSocietyPopup" },
	-- The timeline shows open until the closed signal.
	{ name = "HistoricMoments", closed = "HistoricMoments_Closed" },
	-- Opens the dedication popup: docs/findings/actions/plain-popups.md
	{ name = "EraReviewPopup" },
	-- Opens the voting screen: docs/findings/actions/congress-popups.md
	{ name = "WorldCongressIntro" },
	-- The voting and results screen, whose close does more.
	{ name = "WorldCongressPopup", closeEvent = "DiplomacyActionView_HideCongress" },
	-- Its OK sends ACCEPT_EMERGENCY: docs/findings/actions/congress-popups.md
	{ name = "WorldCrisisPopup" },
	-- A mission ending while it shows waits in its own list.
	{ name = "EspionagePopup" },
	-- Locks: docs/findings/actions/popups.md#project-built-popup
	{ name = "ProjectBuiltPopup", closeButton = "Close" },
	-- Holds the event queue: docs/findings/actions/popups.md#rock-band-popups
	{ name = "RockBandMoviePopup", closeButton = "Close" },
	-- The concert's result.
	{ name = "RockBandPopup" },
	-- A screen: docs/findings/actions/plain-popups.md#great-work-popup
	{
		name = "GreatWorkShowcase",
		isScreen = true,
		sounds = { "Stop_Great_Music", "Stop_Speech_GreatWriting", "Stop_Great_Works_Gallery_Ambience" },
	},
	-- Without a session it shows only the overview.
	{ name = "DiplomacyActionView", isScreen = true, closeButton = "CloseButton", onlyWithoutSession = true },
}

local isCameraStopPending = false

local function IsPopupOpen(popup, context)
	if popup.onlyWithoutSession and SentientSystems_FindOpenSession(Game.GetLocalPlayer()) ~= nil then
		return false
	end

	if popup.isScreen then
		return not context:IsHidden()
	end

	return UIManager:IsInPopupQueue(context)
end

local function ClosePopup(popup, context)
	if popup.closeEvent ~= nil then
		LuaEvents[popup.closeEvent]()
	elseif popup.closeButton ~= nil then
		ContextPtr:LookUpControl("/InGame/" .. popup.name .. "/" .. popup.closeButton):DoLeftClick()
	elseif popup.isScreen then
		context:SetHide(true)
	else
		UIManager:DequeuePopup(context)
	end

	for _, sound in ipairs(popup.sounds or {}) do
		UI.PlaySound(sound)
	end

	if popup.closed ~= nil then
		LuaEvents[popup.closed]()
	end

	if popup.stopsCamera then
		isCameraStopPending = true
	end
end

-- The shared dialog also confirms strikes and cities, so those stay.
local CLOSED_DIALOGS = {
	UnitCaptured = true,
}

local isDialogPending = false

-- Each raise replaces the dialog: docs/findings/actions/in-game-dialogs.md
function SentientSystems_NoteRaisedDialog(id)
	isDialogPending = CLOSED_DIALOGS[id] == true
end

-- A path doesn't reach InGamePopup's controls, but its children do.
local function FindChild(control, id)
	for _, child in ipairs(control:GetChildren() or {}) do
		if child:GetID() == id then
			return child
		end

		local found = FindChild(child, id)

		if found ~= nil then
			return found
		end
	end

	return nil
end

-- Its only button runs InGamePopup's own close.
local function CloseRaisedDialog()
	local context = ContextPtr:LookUpControl("/InGame/InGamePopup")
	local root = context and FindChild(context, "PopupRoot")

	if root == nil or root:IsHidden() then
		return
	end

	local button = FindChild(root, "Button")

	if button ~= nil then
		isDialogPending = false
		button:DoLeftClick()
	end
end

-- A popup whose mode is off has no context.
function SentientSystems_ClosePopups()
	for _, popup in ipairs(SENTIENTSYSTEMS_POPUPS) do
		local context = ContextPtr:LookUpControl("/InGame/" .. popup.name)

		if context ~= nil and IsPopupOpen(popup, context) then
			ClosePopup(popup, context)
		end
	end

	if isDialogPending then
		CloseRaisedDialog()
	end
end

-- Call it when the game finishes playing back its events.
function SentientSystems_StopPopupCamera()
	if isCameraStopPending then
		isCameraStopPending = false
		Events.StopAllCameraAnimations()
	end
end
