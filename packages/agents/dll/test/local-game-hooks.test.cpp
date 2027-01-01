// Tests of the local game hooks with no game: docs/rules/testing.md
#include <windows.h>

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstring>

#include "../src/local-game.h"
#include "../src/statements.h"
#include "check.h"
#include "write-jump.h"

static constexpr std::uint32_t GAME_SIZE = 0x400000;
// Each is the place right after a call to the game mode check.
static constexpr std::uint32_t STATEMENT = 0x187063;
static constexpr std::uint32_t TURN_ENDS[] = { 0x49cc1, 0x5c866, 0x4b754 };
static constexpr std::uint32_t LOCAL_PLAYER_STATEMENT = 0x1870c7;
static constexpr std::uint32_t OTHER_CALLER = 0x15ccbb;
static constexpr std::uint32_t HAS_SESSION = 0x186070;
static constexpr std::uint32_t GET_PLAYERS = 0x305dc0;
static constexpr std::uint32_t FREE_SPACE = 0x1000;
static constexpr int LOCAL_PLAYER = 4;
static constexpr int AGENT = 5;
static constexpr int AI = 6;
static constexpr int NO_PLAYER = 7;

static constexpr std::uint32_t IS_MULTIPLAYER = 0x1657e0;
static constexpr std::uint32_t HANDLE_STATEMENT = 0x187020;
static constexpr std::uint32_t MARK_REPLACED = 0x653280;
static constexpr std::uint32_t STATEMENT_TYPE = 0xbaef29be;
static constexpr int DEAL = 7;
static constexpr int WARNING = 8;

static char* g_game;
static bool g_multiplayer = false;
static int g_playerWithSession = -1;
static int g_setup = 0;

static bool GameIsMultiplayer(void* setup) {
	return setup == &g_setup && g_multiplayer;
}

static bool GameHasSession(int player, int statements) {
	return player == g_playerWithSession && statements == 2;
}

static const char* GameGetPlayers() {
	static char players[0x3000];
	const int localPlayer = LOCAL_PLAYER;

	std::memcpy(players + 0x2da8, &localPlayer, sizeof(localPlayer));

	return players;
}

using FindValue = const int* (*)(void*, std::uint32_t);

// Laid out as the game's, with only the fields that the hook reads.
struct Notification {
	char start[0x140] = {};
	const FindValue* functions = nullptr;
	int statement[3] = {};
	bool hasStatement = true;
	char middle[0x19c - 0x155] = {};
	bool replaced = false;
};

static_assert(offsetof(Notification, functions) == 0x140 && offsetof(Notification, replaced) == 0x19c);

static const int* GameFindValue(void* values, std::uint32_t key) {
	const auto* notification = reinterpret_cast<const Notification*>(static_cast<const char*>(values) - 0x140);

	return key == STATEMENT_TYPE && notification->hasStatement ? notification->statement : nullptr;
}

static const FindValue NOTIFICATION_FUNCTIONS[13] = {
	nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, &GameFindValue,
};

static Notification Request(int type) {
	Notification request;

	request.functions = NOTIFICATION_FUNCTIONS;
	request.statement[2] = type;

	return request;
}

static bool g_samePlayer = true;

static void GameMarkReplaced(char* older, char*) {
	if (g_samePlayer) reinterpret_cast<Notification*>(older)->replaced = true;
}

static const GameFunction& Find(const std::vector<GameFunction>& functions, std::uint32_t offset) {
	return *std::ranges::find(functions, offset, &GameFunction::offset);
}

static void TestReplacedRequests(const GameFunction& function) {
	const auto mark = reinterpret_cast<void (*)(Notification*, Notification*)>(function.replacement);
	Notification deal = Request(DEAL);
	Notification warning = Request(WARNING);
	Notification newerDeal = Request(DEAL);

	*function.original = reinterpret_cast<void*>(&GameMarkReplaced);

	mark(&deal, &warning);
	Check(!deal.replaced, "a request stays beside a newer one of another type");

	mark(&deal, &newerDeal);
	Check(deal.replaced, "a newer request of the same type replaces it");

	mark(&deal, &warning);
	Check(deal.replaced, "a request that was replaced already stays replaced");

	newerDeal.hasStatement = false;
	mark(&warning, &newerDeal);
	Check(!warning.replaced, "a request stays beside one with no type");

	g_samePlayer = false;
	mark(&newerDeal, &newerDeal);
	Check(!newerDeal.replaced, "a request that the game keeps stays");
}

static bool AskFrom(std::uint32_t after) {
	return reinterpret_cast<bool (*)(void*)>(g_game + after - 9)(&g_setup);
}

static void* GameGetPlayer(int id) {
	static int players[NO_PLAYER];

	return id < NO_PLAYER ? &(players[id] = id) : nullptr;
}

static bool GameIsHuman(void* player) {
	return *static_cast<int*>(player) != AI;
}

static bool GameHandleStatement(Statement* statement) {
	const bool delivers = AskFrom(LOCAL_PLAYER_STATEMENT);

	// As the game does, so the hook can't read it after the call.
	if (statement) statement->from = statement->to = NO_PLAYER;

	return delivers;
}

static void TestDeals(const GameFunction& function) {
	const auto handle = reinterpret_cast<bool (*)(Statement*)>(function.replacement);
	const auto delivers = [handle](int from, int to) {
		Statement deal = { nullptr, DEAL, {}, from, to };

		return handle(&deal);
	};

	*function.original = reinterpret_cast<void*>(&GameHandleStatement);

	Check(delivers(LOCAL_PLAYER, AGENT), "a deal from the local player reaches another human player");
	Check(delivers(AGENT, LOCAL_PLAYER), "a deal from another human player reaches the local player");
	Check(!delivers(AI, LOCAL_PLAYER), "an AI's deal gets the game's own answer");
	Check(!delivers(LOCAL_PLAYER, AI), "a deal to an AI gets the game's own answer");
	Check(!delivers(LOCAL_PLAYER, NO_PLAYER), "a deal to no player gets the game's own answer");

	delivers(LOCAL_PLAYER, AGENT);
	Check(!handle(nullptr), "no statement gets the game's own answer");

	g_multiplayer = true;
	Check(delivers(AI, LOCAL_PLAYER), "in multiplayer, the game's own answer stays for an AI's deal");
	g_multiplayer = false;
}

static bool AllTurnsEnd(bool expected) {
	for (const std::uint32_t after : TURN_ENDS) {
		if (AskFrom(after) != expected) return false;
	}

	return true;
}

int wmain(int, wchar_t**) {
	g_game = static_cast<char*>(VirtualAlloc(nullptr, GAME_SIZE, MEM_RESERVE | MEM_COMMIT, PAGE_EXECUTE_READWRITE));

	const std::vector<GameFunction> functions = LocalGameFunctions(reinterpret_cast<HMODULE>(g_game));

	const GameFunction& isMultiplayer = Find(functions, IS_MULTIPLAYER);

	*isMultiplayer.original = reinterpret_cast<void*>(&GameIsMultiplayer);
	WriteJump(g_game + FREE_SPACE, isMultiplayer.replacement);
	WriteJump(g_game + HAS_SESSION, reinterpret_cast<void*>(&GameHasSession));
	WriteJump(g_game + GET_PLAYERS, reinterpret_cast<void*>(&GameGetPlayers));
	WriteJump(g_game + 0x44f00, reinterpret_cast<void*>(&GameGetPlayer));
	WriteJump(g_game + 0x2f9830, reinterpret_cast<void*>(&GameIsHuman));

	for (const std::uint32_t after : { STATEMENT, LOCAL_PLAYER_STATEMENT, TURN_ENDS[0], TURN_ENDS[1], TURN_ENDS[2], OTHER_CALLER }) WriteCaller(g_game + after, g_game + FREE_SPACE);

	Check(AskFrom(STATEMENT), "a request between two other players becomes a notification");
	Check(AllTurnsEnd(true), "a turn ends when no one has a session");
	Check(!AskFrom(OTHER_CALLER), "any other caller gets the game's own answer");

	TestDeals(Find(functions, HANDLE_STATEMENT));

	g_playerWithSession = AGENT;
	Check(AllTurnsEnd(true), "a turn ends when another player has a session");

	g_playerWithSession = LOCAL_PLAYER;
	Check(AllTurnsEnd(false), "a turn waits for the local player's session");
	Check(AskFrom(STATEMENT), "a request to another player still becomes a notification");

	g_multiplayer = true;
	Check(AllTurnsEnd(true) && AskFrom(OTHER_CALLER), "in multiplayer, the game's own answer stays");

	TestReplacedRequests(Find(functions, MARK_REPLACED));

	return g_failures;
}
