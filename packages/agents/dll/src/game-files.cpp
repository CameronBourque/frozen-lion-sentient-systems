// The game's own files: docs/design/agents/dll/loading.md#the-way-in
#include "game-files.h"

#include <windows.h>

#include <string>

// Windows allows no longer path.
static constexpr DWORD MAX_LONG_PATH = 32'768;

static std::filesystem::path ProgramFolder() {
	std::wstring file(MAX_LONG_PATH, L'\0');
	file.resize(GetModuleFileNameW(nullptr, file.data(), MAX_LONG_PATH));

	return std::filesystem::path(file).parent_path();
}

std::filesystem::path GameDllPath() {
	const std::filesystem::path binaries = ProgramFolder().parent_path();
	const std::filesystem::path game = binaries.parent_path().parent_path();

	return game / L"DLC" / L"Expansion2" / L"Binaries" / L"Win64" / L"GameCore_XP2_FinalRelease.dll";
}

std::filesystem::path LocalDataPath() {
	static constexpr wchar_t path[] = L"%LOCALAPPDATA%\\Firaxis Games\\Sid Meier's Civilization VI";
	std::wstring expanded(ExpandEnvironmentStringsW(path, nullptr, 0), L'\0');

	ExpandEnvironmentStringsW(path, expanded.data(), static_cast<DWORD>(expanded.size()));

	// The size counts the null at the end.
	return expanded.c_str();
}
