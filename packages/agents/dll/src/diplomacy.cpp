// The diplomacy hooks: docs/design/agents/dll/hooks.md#diplomacy-dll
#include "diplomacy.h"

#include "local-game-dll.h"

static bool (*g_sendAction)(int, int, std::uint32_t, void*);
static bool (*g_sendsForAnyone)(void*);

// A thread's own, so another thread's action can't use it.
static thread_local bool g_denouncing = false;

static bool SendAction(int fromID, int toID, std::uint32_t type, void* values) {
	if (type == STATUS_ACTION) return true;
	if (type == LOCAL_GAME_ACTION) return LoadLocalGameDll();

	g_denouncing = type == DENOUNCE_ACTION;

	const bool sent = g_sendAction(fromID, toID, type, values);

	g_denouncing = false;

	return sent;
}

// True when GAME_MODE is one where the game sends any player's action.
static bool SendsForAnyone(void* setup) {
	return g_denouncing || g_sendsForAnyone(setup);
}

// docs/findings/actions/diplomacy/denouncements.md has what each one does.
std::vector<GameFunction> DiplomacyFunctions() {
	return {
		{ 0x187ed0, 0xa1, 0x1ed889bff0e2486b, reinterpret_cast<void*>(&SendAction), reinterpret_cast<void**>(&g_sendAction) },
		{ 0x1659f0, 0x9c, 0x919c3f5ecf1845ea, reinterpret_cast<void*>(&SendsForAnyone), reinterpret_cast<void**>(&g_sendsForAnyone) },
		// Drops the action after it asks the one above.
		{ 0x187d30, 0x182, 0x38ce19e306426880 },
	};
}
