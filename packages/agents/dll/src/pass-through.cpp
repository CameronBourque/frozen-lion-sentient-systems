// Passes every export to the game's DLL: docs/design/agents/dll.md#code
#include <windows.h>

#include <filesystem>
#include <string>
#include <system_error>

#include "game-files.h"
#include "log.h"

extern "C" void* g_targets[EXPORT_COUNT];

static constexpr const char* EXPORT_NAMES[EXPORT_COUNT] = {
#include "export-names.inc"
};

static HMODULE g_gameDll;
static INIT_ONCE g_once = INIT_ONCE_STATIC_INIT;

static void* MissingExport() {
	Log(L"The game called an export that its own DLL doesn't have.");

	return nullptr;
}

static BOOL CALLBACK LoadGameDll(PINIT_ONCE, void*, void**) {
	const std::filesystem::path path = GameDllPath();

	g_gameDll = LoadLibraryW(path.c_str());

	if (!g_gameDll) {
		Log(L"The game's DLL didn't load, error " + std::to_wstring(GetLastError()) + L": " + path.wstring());

		return FALSE;
	}

	int missing = 0;

	for (int i = 0; i < EXPORT_COUNT; ++i) {
		void* target = reinterpret_cast<void*>(GetProcAddress(g_gameDll, EXPORT_NAMES[i]));

		if (!target) {
			++missing;
			target = reinterpret_cast<void*>(&MissingExport);
		}

		g_targets[i] = target;
	}

	Log(L"Loaded the game's DLL. Exports: " + std::to_wstring(EXPORT_COUNT) + L", missing: " + std::to_wstring(missing) + L".");

	return TRUE;
}

// Each stub calls it before the game's DLL is loaded.
extern "C" void EnsureGameDll() {
	if (InitOnceExecuteOnce(&g_once, LoadGameDll, nullptr, nullptr)) return;

	MessageBoxW(nullptr, L"The game's Gathering Storm DLL didn't load. SentientSystemsDll.log in the game's Logs folder says why.", L"Sentient Systems Agents", MB_ICONERROR);
	TerminateProcess(GetCurrentProcess(), 1);
}

static BOOL CanLoad() {
	const std::filesystem::path path = GameDllPath();
	std::error_code error;

	if (std::filesystem::exists(path, error)) return TRUE;

	// The game then shows its own message and goes back to the main menu.
	Log(L"The game's DLL isn't there: " + path.wstring());

	return FALSE;
}

BOOL APIENTRY DllMain(HMODULE, DWORD reason, void* processIsEnding) {
	if (reason == DLL_PROCESS_ATTACH) return CanLoad();

	// Each game needs a fresh copy: docs/findings/dll/loading.md
	if (reason == DLL_PROCESS_DETACH && !processIsEnding && g_gameDll) FreeLibrary(g_gameDll);

	return TRUE;
}
