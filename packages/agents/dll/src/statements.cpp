// What players say to each other: docs/findings/dll/ai-requests/hook.md
#include "statements.h"

static constexpr std::uint32_t GET_PLAYER = 0x44f00;
static constexpr std::uint32_t IS_HUMAN = 0x2f9830;

static char* g_game;

bool IsHuman(int playerID) {
	void* player = reinterpret_cast<void* (*)(int)>(g_game + GET_PLAYER)(playerID);

	return player && reinterpret_cast<bool (*)(void*)>(g_game + IS_HUMAN)(player);
}

std::vector<GameFunction> StatementFunctions(HMODULE gameDll) {
	g_game = reinterpret_cast<char*>(gameDll);

	return {
		{ GET_PLAYER, 0xe, 0x52b92ce3466ea486 },
		{ IS_HUMAN, 0x22, 0xa6fbc9682b7552a5 },
	};
}
