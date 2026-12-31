// Hooks for the stand-in, in place of the game's: docs/rules/testing.md
#include "../src/diplomacy.h"
#include "../src/local-game-dll.h"
#include "hooked.h"

static Call g_original;

static uint64_t Replacement(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t fifth) {
	return g_original(a, b, c, d, fifth) + HOOK_ADDS;
}

std::vector<GameFunction> DiplomacyFunctions() {
	return { StandInFunction(HOOKED_EXPORT, WRONG_HASH, &Replacement, &g_original) };
}

extern "C" __declspec(dllexport) bool AskForLocalGame() {
	return LoadLocalGameDll();
}
