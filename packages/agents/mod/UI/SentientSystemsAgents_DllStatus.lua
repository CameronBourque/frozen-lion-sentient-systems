-- Whether our DLL's hooks are on: docs/design/agents/dll/hooks.md#status

-- No action has these types, so the game answers false. See diplomacy.h.
local STATUS_ACTION = 7331
local LOCAL_GAME_ACTION = 7332
local NO_PLAYER = -1

local function IsTrueForAction(actionType)
	return DiplomacyManager.SendAction(NO_PLAYER, NO_PLAYER, actionType, {}) == true
end

-- With the diplomacy hooks, the game sends any player's denouncement.
function SentientSystems_CanDenounceAnyone()
	return IsTrueForAction(STATUS_ACTION)
end

-- Whether the local game hooks are on. The first call adds them.
function SentientSystems_AddLocalGameHooks()
	return IsTrueForAction(LOCAL_GAME_ACTION)
end
