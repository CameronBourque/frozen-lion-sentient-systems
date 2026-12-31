// Loads a DLL that may be damaged: docs/design/agents/dll/loading.md#failures
#include "load-dll.h"

// For a damaged DLL, Windows would hold the game with a message box.
HMODULE LoadQuietly(const std::filesystem::path& path, DWORD& error) {
	DWORD mode = 0;

	SetThreadErrorMode(SEM_FAILCRITICALERRORS, &mode);

	const HMODULE dll = LoadLibraryExW(path.c_str(), nullptr, LOAD_WITH_ALTERED_SEARCH_PATH);

	error = GetLastError();
	SetThreadErrorMode(mode, nullptr);

	return dll;
}
