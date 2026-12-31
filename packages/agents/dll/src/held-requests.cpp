// Requests on hold: docs/findings/dll/ai-requests/keeping.md
#include "held-requests.h"

#include <algorithm>
#include <cstdint>

#include "return-address.h"

static constexpr std::uint32_t FIND_SESSION = 0x185400;
static constexpr std::uint32_t HAS_PENDING_DEAL = 0x58ab20;
static constexpr std::uint32_t GET_PLAYER = 0x44f00;
static constexpr std::uint32_t IS_HUMAN = 0x2f9830;

// The AI sends an agenda comment again itself, after these calls.
static constexpr std::uintptr_t AFTER_AGENDA_KUDOS_OR_WARNING[] = { 0x2aeef2, 0x2af05b };

static constexpr std::uint32_t MAKE_DEAL = 0x84e9dc8a;
static constexpr std::uint32_t MAKE_DEMAND = 0x134ca13e;

// The start of the game's own statement.
struct Statement {
	void (**functions)(Statement*, int);
	std::uint32_t type;
	std::uint32_t unknown[2];
	int from;
	int to;
};

static char* g_game;
static bool (*g_requestSession)(Statement*);
static void (*g_updateSessions)();
// Only the game's thread for the rules calls the hooks, so it has no lock.
static std::vector<Statement*> g_held;

static bool HasSession(const Statement* request) {
	return reinterpret_cast<void* (*)(int, int)>(g_game + FIND_SESSION)(request->from, request->to) != nullptr;
}

static bool IsHuman(int id) {
	void* player = reinterpret_cast<void* (*)(int)>(g_game + GET_PLAYER)(id);

	return player && reinterpret_cast<bool (*)(void*)>(g_game + IS_HUMAN)(player);
}

static bool IsOutdated(const Statement* request) {
	if (request->type != MAKE_DEAL && request->type != MAKE_DEMAND) return false;

	return !reinterpret_cast<bool (*)(int, int)>(g_game + HAS_PENDING_DEAL)(request->from, request->to);
}

// As the game does with a statement that it refuses.
static void Delete(Statement* request) {
	request->functions[0](request, 1);
}

// A newer request replaces one of the same type, as its notification would.
static void Hold(Statement* request) {
	const auto older = std::ranges::find_if(g_held, [request](const Statement* held) {
		return held->type == request->type && held->from == request->from && held->to == request->to;
	});

	if (older == g_held.end()) {
		g_held.push_back(request);
	} else {
		Delete(*older);
		*older = request;
	}
}

static bool RequestSession(Statement* request) {
	const std::uintptr_t caller = reinterpret_cast<std::uintptr_t>(RETURN_ADDRESS()) - reinterpret_cast<std::uintptr_t>(g_game);
	const bool comesAgain = std::ranges::find(AFTER_AGENDA_KUDOS_OR_WARNING, caller) != std::end(AFTER_AGENDA_KUDOS_OR_WARNING);

	if (comesAgain || !HasSession(request) || IsHuman(request->from) || !IsHuman(request->to)) return g_requestSession(request);

	Hold(request);

	return true;
}

// Sends the oldest request of each pair that has no session left.
static void SendHeld() {
	for (std::size_t index = 0; index < g_held.size();) {
		Statement* request = g_held[index];

		if (HasSession(request)) {
			++index;
			continue;
		}

		g_held.erase(g_held.begin() + static_cast<std::ptrdiff_t>(index));

		if (IsOutdated(request)) {
			Delete(request);
		} else {
			g_requestSession(request);
		}
	}
}

// The game calls it on each update.
static void UpdateSessions() {
	SendHeld();
	g_updateSessions();
}

std::vector<GameFunction> HeldRequestFunctions(HMODULE gameDll) {
	g_game = reinterpret_cast<char*>(gameDll);

	return {
		{ 0x187660, 0x26a, 0x1b2d187fbf412538, reinterpret_cast<void*>(&RequestSession), reinterpret_cast<void**>(&g_requestSession) },
		{ 0x186e50, 0x16e, 0xad077a8cb1fdce2d, reinterpret_cast<void*>(&UpdateSessions), reinterpret_cast<void**>(&g_updateSessions) },
		// The callers that send an agenda comment again.
		{ 0x2aee80, 0xdf, 0xd71ad2261dc00ab4 },
		{ 0x2aef60, 0x16e, 0x45109203eb2b5c91 },
		{ FIND_SESSION, 0x40, 0x3ce59e1241f65a97 },
		{ HAS_PENDING_DEAL, 0x101, 0x72f94a6d30bbcbb0 },
		{ GET_PLAYER, 0xe, 0x52b92ce3466ea486 },
		{ IS_HUMAN, 0x22, 0xa6fbc9682b7552a5 },
	};
}
