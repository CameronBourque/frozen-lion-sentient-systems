-- Autosave setting: docs/design/agents/slot-type/game-modes.md#autosaves

-- Added to the player's setting, so the off value still holds it.
local OFF = 900000

-- The game's own value for no autosaves.
local NEVER = 999999

local function GetSetting()
	return Options.GetUserOption("Gameplay", "AutoSaveFrequency")
end

local function SetSetting(value)
	Options.SetUserOption("Gameplay", "AutoSaveFrequency", value)
end

local function IsTurnedOff()
	local setting = GetSetting()

	return setting > OFF and setting < NEVER
end

function SentientSystems_GetAutosaveFrequency()
	return IsTurnedOff() and GetSetting() - OFF or GetSetting()
end

function SentientSystems_TurnOffGameAutosave()
	if not IsTurnedOff() and GetSetting() ~= NEVER then
		SetSetting(GetSetting() + OFF)
	end
end

function SentientSystems_PutBackGameAutosave()
	if IsTurnedOff() then
		SetSetting(GetSetting() - OFF)
	end
end
