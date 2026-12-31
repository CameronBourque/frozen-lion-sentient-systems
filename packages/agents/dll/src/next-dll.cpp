// The DLL that another mod named: docs/design/agents/dll/loading.md#two-ways-in
#include "next-dll.h"

#include <exception>
#include <filesystem>
#include <string>
#include <system_error>

#include "game-files.h"
#include "log.h"
#include "sqlite.h"

static constexpr const char8_t* GAME_PREFIX = u8"GameCore_XP2";

// For a damaged DLL, Windows would hold the game with a message box.
static HMODULE LoadQuietly(const std::filesystem::path& path, DWORD& error) {
	DWORD mode = 0;

	SetThreadErrorMode(SEM_FAILCRITICALERRORS, &mode);

	const HMODULE dll = LoadLibraryExW(path.c_str(), nullptr, LOAD_WITH_ALTERED_SEARCH_PATH);

	error = GetLastError();
	SetThreadErrorMode(mode, nullptr);

	return dll;
}

static HMODULE FindNextDll() {
	const std::filesystem::path data = LocalDataPath();
	// The live database is locked now: docs/findings/dll/chaining.md
	const Rows saved = Query(data / L"Cache" / L"DebugConfiguration.sqlite", "SELECT DllPrefix, PackageId FROM SentientSystemsNextDll");

	if (saved.empty() || saved[0][0] == GAME_PREFIX) return nullptr;

	const std::filesystem::path file = saved[0][0] + u8"_FinalRelease.dll";
	const Rows mods = Query(data / L"Mods.sqlite", "SELECT Path FROM Mods JOIN ScannedFiles USING (ScannedFileRowId) WHERE lower(ModId) = lower(?)", { saved[0][1] });

	// Two copies of a mod share its ID, and one may lack the DLL.
	for (const auto& mod : mods) {
		std::filesystem::path path = std::filesystem::path(mod[0]).parent_path() / L"Binaries" / L"Win64" / file;
		std::error_code error;

		if (!std::filesystem::exists(path, error)) continue;

		DWORD loadError = 0;
		const HMODULE dll = LoadQuietly(path.make_preferred(), loadError);

		if (dll) {
			Log(L"Loaded another mod's DLL: " + path.wstring());

			return dll;
		}

		Log(L"Another mod's DLL didn't load, error " + std::to_wstring(loadError) + L": " + path.wstring());
	}

	Log(L"Playing without another mod's DLL: " + file.wstring());

	return nullptr;
}

HMODULE LoadNextDll() {
	try {
		return FindNextDll();
	} catch (const std::exception&) {
		Log(L"The search for another mod's DLL failed.");

		return nullptr;
	}
}
