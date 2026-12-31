// The local game DLL: docs/design/agents/dll/hooks.md#local-game-dll
#pragma once

#include <windows.h>

#include <vector>

#include "hooks.h"

// CMakeLists.txt gives the DLL this name, and it exports the function.
inline constexpr const wchar_t* LOCAL_GAME_DLL = L"SentientSystemsLocalGame.dll";
inline constexpr const char* ADD_LOCAL_GAME_HOOKS = "AddLocalGameHooks";

std::vector<GameFunction> LocalGameFunctions(HMODULE gameDll);
