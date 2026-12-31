// Checks code, then hooks it: docs/design/agents/dll/loading.md#hook-check
#include "hooks.h"

#include <MinHook.h>

#include <cwchar>
#include <fstream>
#include <iterator>
#include <span>
#include <string>

#include "game-files.h"
#include "log.h"

static std::wstring Hex(std::uint64_t number) {
	wchar_t text[32];

	std::swprintf(text, std::size(text), L"0x%llx", static_cast<unsigned long long>(number));

	return text;
}

// FNV-1a, which finds a change but not a forgery.
std::uint64_t HashCode(const std::vector<char>& code) {
	std::uint64_t hash = 0xcbf29ce484222325;

	for (const char byte : code) hash = (hash ^ static_cast<unsigned char>(byte)) * 0x100000001b3;

	return hash;
}

// Another mod may have changed the code in memory, but not in the file.
static std::vector<char> ReadCode(std::ifstream& file, HMODULE gameDll, const GameFunction& function) {
	const char* base = reinterpret_cast<const char*>(gameDll);
	const auto* headers = reinterpret_cast<const IMAGE_NT_HEADERS*>(base + reinterpret_cast<const IMAGE_DOS_HEADER*>(base)->e_lfanew);

	for (const IMAGE_SECTION_HEADER& section : std::span(IMAGE_FIRST_SECTION(headers), headers->FileHeader.NumberOfSections)) {
		const std::uint64_t start = section.VirtualAddress;

		if (function.offset < start || function.offset + std::uint64_t{ function.size } > start + section.SizeOfRawData) continue;

		std::vector<char> code(function.size);

		file.seekg(section.PointerToRawData + (function.offset - start));

		if (file.read(code.data(), function.size)) return code;
	}

	return {};
}

static bool IsKnown(HMODULE gameDll, const std::vector<GameFunction>& functions) {
	std::ifstream file(GameDllPath(), std::ios::binary);

	for (const GameFunction& function : functions) {
		const std::vector<char> code = ReadCode(file, gameDll, function);

		if (!code.empty() && HashCode(code) == function.hash) continue;

		const std::wstring found = code.empty() ? L"no code" : L"the hash " + Hex(HashCode(code));

		Log(L"Hooked nothing, because the game isn't a version that this DLL knows. At " + Hex(function.offset) + L", it has " + found + L".");

		return false;
	}

	return true;
}

bool AddHooks(HMODULE gameDll, const std::vector<GameFunction>& functions) {
	if (!IsKnown(gameDll, functions)) return false;

	MH_STATUS status = MH_Initialize();
	int hooked = 0;

	for (const GameFunction& function : functions) {
		if (status != MH_OK || !function.replacement) continue;

		status = MH_CreateHook(reinterpret_cast<char*>(gameDll) + function.offset, function.replacement, function.original);
		++hooked;
	}

	if (status == MH_OK) status = MH_EnableHook(MH_ALL_HOOKS);

	if (status != MH_OK) {
		RemoveHooks();
		Log(L"Hooked nothing, because MinHook failed with status " + std::to_wstring(status) + L".");

		return false;
	}

	Log(L"The game is a version that this DLL knows. Functions checked: " + std::to_wstring(functions.size()) + L", hooked: " + std::to_wstring(hooked) + L".");

	return true;
}

// Turning off one hook alone can crash a thread inside it.
void RemoveHooks() {
	MH_Uninitialize();
}
