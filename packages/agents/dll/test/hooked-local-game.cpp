// Local game hooks for the stand-in: docs/rules/testing.md
#include "../src/local-game.h"
#include "hooked.h"

static Call g_original;

static uint64_t Replacement(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t fifth) {
	return g_original(a, b, c, d, fifth) + LOCAL_HOOK_ADDS;
}

std::vector<GameFunction> LocalGameFunctions(HMODULE) {
	return { StandInFunction(LOCAL_HOOKED_EXPORT, LOCAL_WRONG_HASH, &Replacement, &g_original) };
}
