// What the hook test and its DLL share: docs/rules/testing.md
#pragma once

#include <windows.h>

#include <cstdint>

#include "../src/hooks.h"

// The hooks go in after its first call, so that call shows when.
inline constexpr const char* HOOKED_EXPORT = "DllCreateGameContext";
inline constexpr uint64_t HOOK_ADDS = 1'000;
inline constexpr std::uint32_t CHECKED_SIZE = 16;
inline constexpr const wchar_t* WRONG_HASH = L"SENTIENT_SYSTEMS_WRONG_HASH";

// The same for the local game DLL, which hooks another export.
inline constexpr const char* LOCAL_HOOKED_EXPORT = "DllDestroyGameContext";
inline constexpr uint64_t LOCAL_HOOK_ADDS = 2'000;
inline constexpr const wchar_t* LOCAL_WRONG_HASH = L"SENTIENT_SYSTEMS_LOCAL_WRONG_HASH";

// The hooked test DLL exports it, in place of the call from Lua.
inline constexpr const char* ASK_FOR_LOCAL_GAME = "AskForLocalGame";

using Call = uint64_t (*)(uint64_t, uint64_t, uint64_t, uint64_t, uint64_t);

// An export of the stand-in, as an entry of a DLL's list.
inline GameFunction StandInFunction(const char* name, const wchar_t* wrongHash, Call replacement, Call* original) {
	const HMODULE game = GetModuleHandleW(L"GameCore_XP2_FinalRelease.dll");
	const char* code = reinterpret_cast<const char*>(GetProcAddress(game, name));
	const std::uint64_t hash = HashCode({ code, code + CHECKED_SIZE });
	const bool wrong = GetEnvironmentVariableW(wrongHash, nullptr, 0) > 0;

	return {
		static_cast<std::uint32_t>(code - reinterpret_cast<const char*>(game)),
		CHECKED_SIZE,
		wrong ? hash + 1 : hash,
		reinterpret_cast<void*>(replacement),
		reinterpret_cast<void**>(original),
	};
}
