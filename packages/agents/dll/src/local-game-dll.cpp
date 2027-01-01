// Loads that DLL: docs/design/agents/dll/loading.md#the-local-game-dll
#include "local-game-dll.h"

#include <windows.h>

#include <filesystem>
#include <string>

#include "game-files.h"
#include "load-dll.h"
#include "local-game.h"
#include "log.h"

static HMODULE g_localGameDll;

static bool LoadAndHook() {
	const std::filesystem::path path = OurFolder() / LOCAL_GAME_DLL;
	DWORD error = 0;

	g_localGameDll = LoadQuietly(path, error);

	if (!g_localGameDll) {
		Log(L"The local game DLL didn't load, error " + std::to_wstring(error) + L": " + path.wstring());

		return false;
	}

	Log(L"Loaded the local game DLL, which adds its hooks next: " + path.wstring());

	const auto addHooks = reinterpret_cast<bool (*)(HMODULE)>(reinterpret_cast<void*>(GetProcAddress(g_localGameDll, ADD_LOCAL_GAME_HOOKS)));

	return addHooks && addHooks(GetModuleHandleW(GameDllPath().c_str()));
}

bool LoadLocalGameDll() {
	static const bool hooked = LoadAndHook();

	return hooked;
}

void UnloadLocalGameDll() {
	if (g_localGameDll) FreeLibrary(g_localGameDll);
}
