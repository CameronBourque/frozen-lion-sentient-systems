// Its way in: docs/design/agents/dll/loading.md#the-local-game-dll
#include <windows.h>

#include "hooks.h"
#include "local-game.h"

extern "C" __declspec(dllexport) bool AddLocalGameHooks(HMODULE gameDll) {
	return AddHooks(gameDll, LocalGameFunctions(gameDll));
}

BOOL APIENTRY DllMain(HMODULE, DWORD reason, void* processIsEnding) {
	if (reason == DLL_PROCESS_DETACH && !processIsEnding) RemoveHooks();

	return TRUE;
}
