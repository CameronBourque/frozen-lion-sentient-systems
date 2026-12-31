// Tests of the local game hooks with no game: docs/rules/testing.md
#include <windows.h>

#include <cstdint>
#include <cstring>

#include "../src/local-game.h"
#include "check.h"

static constexpr std::uint32_t GAME_SIZE = 0x400000;
// Each is the place right after a call to the game mode check.
static constexpr std::uint32_t STATEMENT = 0x187063;
static constexpr std::uint32_t TURN_ENDS[] = { 0x49cc1, 0x5c866, 0x4b754 };
static constexpr std::uint32_t OTHER_CALLER = 0x1870c7;
static constexpr std::uint32_t HAS_SESSION = 0x186070;
static constexpr std::uint32_t GET_PLAYERS = 0x305dc0;
static constexpr std::uint32_t FREE_SPACE = 0x1000;
static constexpr int LOCAL_PLAYER = 4;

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

// mov rax, target; jmp rax
static void WriteJump(std::uint32_t place, void* target) {
	std::memcpy(g_game + place, "\x48\xb8", 2);
	std::memcpy(g_game + place + 2, &target, sizeof(target));
	std::memcpy(g_game + place + 10, "\xff\xe0", 2);
}

// sub rsp, 28h; call the jump; add rsp, 28h; ret
static void WriteCaller(std::uint32_t after) {
	const std::int32_t distance = static_cast<std::int32_t>(FREE_SPACE) - static_cast<std::int32_t>(after);

	std::memcpy(g_game + after - 9, "\x48\x83\xec\x28\xe8", 5);
	std::memcpy(g_game + after - 4, &distance, sizeof(distance));
	std::memcpy(g_game + after, "\x48\x83\xc4\x28\xc3", 5);
}

static bool AskFrom(std::uint32_t after) {
	return reinterpret_cast<bool (*)(void*)>(g_game + after - 9)(&g_setup);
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

	*functions[0].original = reinterpret_cast<void*>(&GameIsMultiplayer);
	WriteJump(FREE_SPACE, functions[0].replacement);
	WriteJump(HAS_SESSION, reinterpret_cast<void*>(&GameHasSession));
	WriteJump(GET_PLAYERS, reinterpret_cast<void*>(&GameGetPlayers));

	for (const std::uint32_t after : { STATEMENT, TURN_ENDS[0], TURN_ENDS[1], TURN_ENDS[2], OTHER_CALLER }) WriteCaller(after);

	Check(AskFrom(STATEMENT), "a request between two other players becomes a notification");
	Check(AllTurnsEnd(true), "a turn ends when no one has a session");
	Check(!AskFrom(OTHER_CALLER), "any other caller gets the game's own answer");

	g_playerWithSession = LOCAL_PLAYER + 1;
	Check(AllTurnsEnd(true), "a turn ends when another player has a session");

	g_playerWithSession = LOCAL_PLAYER;
	Check(AllTurnsEnd(false), "a turn waits for the local player's session");
	Check(AskFrom(STATEMENT), "a request to another player still becomes a notification");

	g_multiplayer = true;
	Check(AllTurnsEnd(true) && AskFrom(OTHER_CALLER), "in multiplayer, the game's own answer stays");

	return g_failures;
}
