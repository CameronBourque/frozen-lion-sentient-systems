// Hooks for the stand-in, in place of the game's: docs/rules/testing.md
#include <cstdint>

#include "../src/diplomacy.h"
#include "hooked.h"

using Call = uint64_t (*)(uint64_t, uint64_t, uint64_t, uint64_t, uint64_t);

static Call g_original;

static uint64_t Replacement(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t fifth) {
	return g_original(a, b, c, d, fifth) + HOOK_ADDS;
}

std::vector<GameFunction> DiplomacyFunctions() {
	const HMODULE game = GetModuleHandleW(L"GameCore_XP2_FinalRelease.dll");
	const char* code = reinterpret_cast<const char*>(GetProcAddress(game, HOOKED_EXPORT));
	const std::uint64_t hash = HashCode({ code, code + CHECKED_SIZE });
	const bool wrong = GetEnvironmentVariableW(WRONG_HASH, nullptr, 0) > 0;

	return { {
		static_cast<std::uint32_t>(code - reinterpret_cast<const char*>(game)),
		CHECKED_SIZE,
		wrong ? hash + 1 : hash,
		reinterpret_cast<void*>(&Replacement),
		reinterpret_cast<void**>(&g_original),
	} };
}
