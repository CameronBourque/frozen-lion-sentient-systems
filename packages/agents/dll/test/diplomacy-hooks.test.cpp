// Tests of the diplomacy hooks with no game: docs/rules/testing.md
#include "../src/diplomacy.h"
#include "../src/local-game-dll.h"
#include "check.h"

static constexpr std::uint32_t OTHER_ACTION = 0x84e9dc8a;

static bool (*g_isSentForAnyone)(void*);
static bool g_gameSends = false;
static int g_calls = 0;
static int g_values = 0;
static bool g_localGameHooked = false;

// In place of the one that loads the DLL.
bool LoadLocalGameDll() {
	return g_localGameHooked;
}

static bool GameSendsForAnyone(void*) {
	return g_gameSends;
}

// Asks the hooked check, as the game's own does inside this call.
static bool GameSendAction(int fromID, int toID, std::uint32_t, void* values) {
	++g_calls;

	return fromID == 1 && toID == 4 && values == &g_values && g_isSentForAnyone(nullptr);
}

int wmain(int, wchar_t**) {
	const std::vector<GameFunction> functions = DiplomacyFunctions();
	const auto send = reinterpret_cast<bool (*)(int, int, std::uint32_t, void*)>(functions[0].replacement);

	g_isSentForAnyone = reinterpret_cast<bool (*)(void*)>(functions[1].replacement);
	*functions[0].original = reinterpret_cast<void*>(&GameSendAction);
	*functions[1].original = reinterpret_cast<void*>(&GameSendsForAnyone);

	Check(send(1, 4, DENOUNCE_ACTION, &g_values), "a denouncement goes out for any player");
	Check(!g_isSentForAnyone(nullptr), "the game's own answer is back after it");
	Check(!send(1, 4, OTHER_ACTION, &g_values), "any other action gets the game's own answer");
	Check(g_calls == 2, "both reach the game");

	g_gameSends = true;
	Check(send(1, 4, OTHER_ACTION, &g_values), "in hotseat, the game still sends every action");

	Check(send(-1, -1, STATUS_ACTION, nullptr), "the status is true");
	Check(!send(-1, -1, LOCAL_GAME_ACTION, nullptr), "the local game hooks are off when they can't go in");

	g_localGameHooked = true;
	Check(send(-1, -1, LOCAL_GAME_ACTION, nullptr), "the local game hooks are on once they are in");
	Check(g_calls == 3, "neither status reaches the game");

	return g_failures;
}
