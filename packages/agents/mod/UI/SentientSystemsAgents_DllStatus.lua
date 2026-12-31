-- Whether our DLL's hooks are on: docs/design/agents/dll/hooks.md#status

-- No action has this type, so the game's answer is false. See diplomacy.h.
local STATUS_ACTION = 7331
local NO_PLAYER = -1

-- With the diplomacy hooks, the game sends any player's denouncement.
function SentientSystems_CanDenounceAnyone()
	return DiplomacyManager.SendAction(NO_PLAYER, NO_PLAYER, STATUS_ACTION, {}) == true
end
