// Loads that DLL: docs/design/agents/dll/loading.md#the-local-game-dll
#pragma once

// Whether its hooks are on. Only the first call loads it.
bool LoadLocalGameDll();
void UnloadLocalGameDll();
