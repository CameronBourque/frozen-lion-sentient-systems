// The diplomacy hooks: docs/design/agents/dll/hooks.md#diplomacy-dll
#pragma once

#include <cstdint>
#include <vector>

#include "hooks.h"

// DiplomacyActionTypes.DENOUNCE in Lua, where it is negative.
inline constexpr std::uint32_t DENOUNCE_ACTION = 0x95fde458;

// No action has these types. The agent players mod's Lua sends them too.
inline constexpr std::uint32_t STATUS_ACTION = 7331;
inline constexpr std::uint32_t LOCAL_GAME_ACTION = 7332;

std::vector<GameFunction> DiplomacyFunctions();
