// Tests of the check before a hook, and of the hook: docs/rules/testing.md
#include <windows.h>

#include <cstdint>

#include "check.h"
#include "hooked.h"

using Call = uint64_t (*)(uint64_t, uint64_t, uint64_t, uint64_t, uint64_t);

static constexpr wchar_t GAME_DLL[] = L"GameCore_XP2_FinalRelease.dll";

static uint64_t CallExport(HMODULE dll) {
	return reinterpret_cast<Call>(reinterpret_cast<void*>(GetProcAddress(dll, HOOKED_EXPORT)))(0, 0, 0, 0, 0);
}

int wmain(int, wchar_t** arguments) {
	const std::filesystem::path folder = arguments[2];
	const std::filesystem::path log = UseTestLog(folder);
	// Another mod can keep the game's DLL loaded after ours is gone.
	const HMODULE game = LoadLibraryW((folder / "DLC" / "Expansion2" / "Binaries" / "Win64" / GAME_DLL).c_str());
	const uint64_t plain = CallExport(game);

	for (const char* title : { "a game", "the next game" }) {
		std::printf("%s:\n", title);

		const HMODULE ours = LoadLibraryW(arguments[3]);

		Check(CallExport(ours) == plain, "the hooks wait until the game has its context");
		Check(CallExport(ours) == plain + HOOK_ADDS, "the hook runs, and calls the game's own function");
		FreeLibrary(ours);
		Check(CallExport(game) == plain, "the hook is gone when our DLL unloads");
	}

	Check(LogHas(log, "Functions checked: 1, hooked: 1."), "the log counts the hooks");

	std::printf("a wrong hash:\n");
	SetEnvironmentVariableW(WRONG_HASH, L"1");

	const HMODULE ours = LoadLibraryW(arguments[3]);

	CallExport(ours);
	Check(CallExport(ours) == plain, "a wrong hash hooks nothing");
	Check(LogHas(log, "Hooked nothing, because the game isn't a version that this DLL knows."), "the log says why");
	FreeLibrary(ours);

	return g_failures;
}
