// Tests of the local game DLL behind ours: docs/rules/testing.md
#include <windows.h>

#include <cstdint>
#include <fstream>

#include "../src/local-game.h"
#include "check.h"
#include "hooked.h"

static constexpr wchar_t GAME_DLL[] = L"GameCore_XP2_FinalRelease.dll";

template <typename Function>
static Function Export(HMODULE dll, const char* name) {
	return reinterpret_cast<Function>(reinterpret_cast<void*>(GetProcAddress(dll, name)));
}

static uint64_t CallExport(HMODULE dll, const char* name) {
	return Export<Call>(dll, name)(0, 0, 0, 0, 0);
}

struct Test {
	std::filesystem::path folder;
	std::filesystem::path dll;
	std::filesystem::path log = {};
	HMODULE ours = nullptr;

	// A game that has begun, with a new log.
	void Start(const char* title) {
		std::printf("%s:\n", title);
		log = UseTestLog(folder);
		ours = LoadLibraryW(dll.c_str());
		CallExport(ours, HOOKED_EXPORT);
	}

	bool Ask() const {
		return Export<bool (*)()>(ours, ASK_FOR_LOCAL_GAME)();
	}

	void Stop() const {
		FreeLibrary(ours);
		Check(!GetModuleHandleW(LOCAL_GAME_DLL), "the local game DLL isn't loaded after the game");
	}
};

int wmain(int, wchar_t** arguments) {
	// Node turns off the error boxes that would stop a game.
	SetErrorMode(0);

	const std::filesystem::path game = arguments[2];
	const std::filesystem::path folder = game / "local-game";
	const std::filesystem::path localGame = folder / LOCAL_GAME_DLL;
	const auto replace = std::filesystem::copy_options::overwrite_existing;

	std::filesystem::create_directories(folder);
	std::filesystem::remove(localGame);
	std::filesystem::copy_file(arguments[3], folder / "ours.dll", replace);

	Test test{ folder, folder / "ours.dll" };
	// Another mod can keep the game's DLL loaded after ours is gone.
	const HMODULE gameDll = LoadLibraryW((game / "DLC" / "Expansion2" / "Binaries" / "Win64" / GAME_DLL).c_str());
	const uint64_t plain = CallExport(gameDll, HOOKED_EXPORT);
	const uint64_t localPlain = CallExport(gameDll, LOCAL_HOOKED_EXPORT);

	const auto checkOff = [&](const char* reason) {
		Check(!test.Ask(), "the answer is false");
		Check(!test.Ask(), "a repeated call gets the same answer");
		Check(LogHas(test.log, reason), "the log says why");
		Check(CallExport(gameDll, LOCAL_HOOKED_EXPORT) == localPlain, "no local game hook is on");
		Check(CallExport(gameDll, HOOKED_EXPORT) == plain + HOOK_ADDS, "the diplomacy hook stays on");
		test.Stop();
	};

	test.Start("a missing DLL");
	checkOff("The local game DLL didn't load, error ");

	std::ofstream(localGame) << "not a DLL";
	test.Start("a damaged DLL");
	checkOff("The local game DLL didn't load, error ");

	std::filesystem::copy_file(arguments[4], localGame, replace);
	test.Start("the DLL that ships, beside a game it doesn't know");
	checkOff("Hooked nothing, because the game isn't a version that this DLL knows.");

	std::filesystem::copy_file(arguments[5], localGame, replace);
	SetEnvironmentVariableW(LOCAL_WRONG_HASH, L"1");
	test.Start("a wrong hash");
	checkOff("Hooked nothing, because the game isn't a version that this DLL knows.");
	SetEnvironmentVariableW(LOCAL_WRONG_HASH, nullptr);

	for (const char* title : { "a local game", "the next local game" }) {
		test.Start(title);
		Check(CallExport(gameDll, LOCAL_HOOKED_EXPORT) == localPlain, "the hook waits for the call");
		Check(test.Ask(), "the answer is true");
		Check(CallExport(gameDll, LOCAL_HOOKED_EXPORT) == localPlain + LOCAL_HOOK_ADDS, "the hook runs, and calls the game's own function");
		Check(test.Ask(), "a repeated call gets the same answer");
		Check(CallExport(gameDll, LOCAL_HOOKED_EXPORT) == localPlain + LOCAL_HOOK_ADDS, "a repeated call adds no second hook");
		Check(CallExport(gameDll, HOOKED_EXPORT) == plain + HOOK_ADDS, "the diplomacy hook stays on");
		test.Stop();
		Check(CallExport(gameDll, LOCAL_HOOKED_EXPORT) == localPlain, "the hook is gone after the game");
	}

	test.Start("a game that doesn't ask");
	Check(!GetModuleHandleW(LOCAL_GAME_DLL), "the local game DLL isn't loaded");
	Check(!LogHas(test.log, "local game DLL"), "the log doesn't name it");
	test.Stop();

	return g_failures;
}
