// The local game hooks: docs/design/agents/dll/hooks.md#local-game-dll
#include "local-game.h"

#include <cstdint>

#include "held-requests.h"
#include "return-address.h"
#include "statements.h"

// docs/findings/dll/ai-requests/hook.md has what each place does.
static constexpr std::uint32_t HAS_SESSION = 0x186070;
static constexpr std::uint32_t GET_PLAYERS = 0x305dc0;
static constexpr std::uint32_t LOCAL_PLAYER_FIELD = 0x2da8;
static constexpr int ANY_STATEMENT = 2;

// Where the game mode check returns to in each caller.
static constexpr std::uintptr_t AFTER_STATEMENT = 0x187063;
// docs/findings/dll/human-deals.md
static constexpr std::uintptr_t AFTER_LOCAL_PLAYER_STATEMENT = 0x1870c7;
static constexpr std::uintptr_t AFTER_AI_TURN = 0x49cc1;
static constexpr std::uintptr_t AFTER_PLAYER_TURN = 0x5c866;
static constexpr std::uintptr_t AFTER_GAME_TURN = 0x4b754;

// Fields of a notification: docs/findings/dll/ai-requests/keeping.md
static constexpr std::uint32_t VALUES = 0x140;
static constexpr std::uint32_t REPLACED = 0x19c;
static constexpr std::uint32_t STATEMENT_TYPE = 0xbaef29be;
static constexpr int FIND_VALUE = 12;

static char* g_game;
static bool (*g_isMultiplayer)(void*);
static bool (*g_handleStatement)(Statement*);
static void (*g_markReplaced)(char*, char*);

static bool g_isBetweenHumans = false;

static bool HasLocalPlayerSession() {
	const char* players = reinterpret_cast<const char* (*)()>(g_game + GET_PLAYERS)();
	const int localPlayer = *reinterpret_cast<const int*>(players + LOCAL_PLAYER_FIELD);

	return reinterpret_cast<bool (*)(int, int)>(g_game + HAS_SESSION)(localPlayer, ANY_STATEMENT);
}

// Whether the game mode is anything but single player.
static bool IsMultiplayer(void* setup) {
	const std::uintptr_t caller = reinterpret_cast<std::uintptr_t>(RETURN_ADDRESS()) - reinterpret_cast<std::uintptr_t>(g_game);
	const bool answer = g_isMultiplayer(setup);

	switch (caller) {
		case AFTER_STATEMENT:
			return true;
		case AFTER_LOCAL_PLAYER_STATEMENT:
			return answer || g_isBetweenHumans;
		case AFTER_AI_TURN:
		case AFTER_PLAYER_TURN:
		case AFTER_GAME_TURN:
			return answer || !HasLocalPlayerSession();
		default:
			return answer;
	}
}

// The game asks for the mode in this call, and may delete the statement.
static bool HandleStatement(Statement* statement) {
	g_isBetweenHumans = statement && IsHuman(statement->from) && IsHuman(statement->to);

	return g_handleStatement(statement);
}

static int StatementType(char* notification) {
	using FindValue = const int* (*)(void*, std::uint32_t);

	void* values = notification + VALUES;
	const FindValue* functions = *static_cast<const FindValue* const*>(values);
	const int* value = functions[FIND_VALUE](values, STATEMENT_TYPE);

	return value ? value[2] : -1;
}

// The game marks an older request from the same player, of any type.
static void MarkReplaced(char* older, char* newer) {
	const bool wasReplaced = older[REPLACED];

	g_markReplaced(older, newer);

	if (!wasReplaced && older[REPLACED] && StatementType(older) != StatementType(newer)) older[REPLACED] = 0;
}

std::vector<GameFunction> LocalGameFunctions(HMODULE gameDll) {
	g_game = reinterpret_cast<char*>(gameDll);

	std::vector<GameFunction> functions = {
		{ 0x1657e0, 0x54, 0xa5a0bdcb4785b2f3, reinterpret_cast<void*>(&IsMultiplayer), reinterpret_cast<void**>(&g_isMultiplayer) },
		// The callers, in the order of the places above.
		{ 0x187020, 0x323, 0xea985e21ff48d1ea, reinterpret_cast<void*>(&HandleStatement), reinterpret_cast<void**>(&g_handleStatement) },
		{ 0x49bb0, 0x19b, 0x877addf557c6ed21 },
		{ 0x5c4a0, 0x570, 0x3a81e4a5d1ae36bd },
		{ 0x4afd0, 0x8bb, 0x712232421f4e4abd },
		{ HAS_SESSION, 0x70, 0x88fe30f71d686dbd },
		{ GET_PLAYERS, 0x8, 0x2a16fae69470251c },
		{ 0x653280, 0x1b0, 0x6cd90fc953e7c511, reinterpret_cast<void*>(&MarkReplaced), reinterpret_cast<void**>(&g_markReplaced) },
	};
	const std::vector<GameFunction> heldRequests = HeldRequestFunctions(gameDll);

	functions.insert(functions.end(), heldRequests.begin(), heldRequests.end());

	return functions;
}
