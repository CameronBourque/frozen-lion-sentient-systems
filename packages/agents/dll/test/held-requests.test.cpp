// Tests of the requests on hold with no game: docs/rules/testing.md
#include <windows.h>

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <utility>
#include <vector>

#include "../src/held-requests.h"
#include "check.h"
#include "write-jump.h"

static constexpr std::uint32_t GAME_SIZE = 0x600000;
static constexpr std::uint32_t REQUEST_SESSION = 0x187660;
static constexpr std::uint32_t UPDATE_SESSIONS = 0x186e50;
static constexpr std::uint32_t FREE_SPACE = 0x1000;
// Each is the place right after a call that requests a session.
static constexpr std::uint32_t AGENDA_COMMENTS[] = { 0x2aeef2, 0x2af05b };
static constexpr std::uint32_t OTHER_CALLER = 0x58c376;

static constexpr std::uint32_t DEAL = 0x84e9dc8a;
static constexpr std::uint32_t DEMAND = 0x134ca13e;
static constexpr std::uint32_t WARNING = 1;
static constexpr std::uint32_t GREETING = 2;
static constexpr int YOU = 0;
static constexpr int AGENT = 1;
static constexpr int AI = 8;
static constexpr int OTHER_AI = 9;

struct Request {
	void (**functions)(Request*, int);
	std::uint32_t type;
	std::uint32_t unknown[2];
	int from;
	int to;
};

static_assert(offsetof(Request, type) == 0x8 && offsetof(Request, from) == 0x14 && offsetof(Request, to) == 0x18);

struct Pair {
	int from;
	int to;
};

static char* g_game;
static bool (*g_request)(Request*);
static void (*g_update)();
static std::vector<Pair> g_sessions;
static std::vector<Request*> g_sent;
static std::vector<Request*> g_deleted;
static bool g_dealPending = true;
static int g_updates = 0;
static std::size_t g_sentAtUpdate = 0;

static void DeleteRequest(Request* request, int freeMemory) {
	if (freeMemory == 1) g_deleted.push_back(request);
}

static void (*g_functions[])(Request*, int) = { &DeleteRequest };

static Request Make(std::uint32_t type, int from, int to) {
	return { g_functions, type, {}, from, to };
}

static void* GameFindSession(int from, int to) {
	const auto session = std::ranges::find_if(g_sessions, [from, to](const Pair& pair) { return pair.from == from && pair.to == to; });

	return session == g_sessions.end() ? nullptr : &*session;
}

// As in the game, a request that is sent opens the session.
static bool GameRequestSession(Request* request) {
	if (GameFindSession(request->from, request->to)) return false;

	g_sent.push_back(request);
	g_sessions.push_back({ request->from, request->to });

	return true;
}

static void GameUpdateSessions() {
	++g_updates;
	g_sentAtUpdate = g_sent.size();
}

static bool GameHasPendingDeal(int from, int to) {
	return g_dealPending && from == AI && to == AGENT;
}

static void* GameGetPlayer(int id) {
	static int players[OTHER_AI + 1];

	return &(players[id] = id);
}

static bool GameIsHuman(void* player) {
	return *static_cast<int*>(player) <= AGENT;
}

static void Start(std::vector<Pair> sessions) {
	g_sessions.clear();
	g_update();
	g_sessions = std::move(sessions);
	g_sent.clear();
	g_deleted.clear();
	g_dealPending = true;
}

static void CloseSessionsAndUpdate() {
	g_sessions.clear();
	g_update();
}

static bool RequestFrom(std::uint32_t after, Request* request) {
	return reinterpret_cast<bool (*)(Request*)>(g_game + after - 9)(request);
}

using Requests = std::vector<Request*>;

static void TestHold() {
	Request warning = Make(WARNING, AI, AGENT);

	Start({});
	Check(g_request(&warning) && g_sent == Requests{ &warning }, "a request goes out at once when no session is open");

	Start({ { AI, AGENT } });
	Check(g_request(&warning) && g_sent.empty() && g_deleted.empty(), "a request is held while a session is open");

	g_update();
	Check(g_sent.empty(), "it stays held until the session closes");

	CloseSessionsAndUpdate();
	Check(g_sent == Requests{ &warning } && g_sentAtUpdate == 1, "it goes out before the update that follows");

	CloseSessionsAndUpdate();
	Check(g_sent.size() == 1, "it goes out once");
}

static void TestOrder() {
	Request greeting = Make(GREETING, AI, AGENT);
	Request warning = Make(WARNING, AI, AGENT);
	Request other = Make(WARNING, OTHER_AI, AGENT);

	Start({ { AI, AGENT }, { OTHER_AI, AGENT } });
	g_request(&greeting);
	g_request(&warning);
	g_request(&other);

	g_sessions = { { AI, AGENT } };
	g_update();
	Check(g_sent == Requests{ &other }, "a pair with a session doesn't hold up another pair");

	CloseSessionsAndUpdate();
	Check(g_sent == Requests{ &other, &greeting }, "the oldest request of a pair goes first, and opens a session");

	CloseSessionsAndUpdate();
	Check(g_sent == Requests{ &other, &greeting, &warning }, "the next one follows when that session closes");
}

static void TestSameType() {
	Request older = Make(WARNING, AI, AGENT);
	Request newer = Make(WARNING, AI, AGENT);
	Request toYou = Make(WARNING, AI, YOU);

	Start({ { AI, AGENT }, { AI, YOU } });
	g_request(&older);
	g_request(&toYou);
	g_request(&newer);
	Check(g_deleted == Requests{ &older }, "a newer request of the same type replaces the held one");

	CloseSessionsAndUpdate();
	Check(g_sent == Requests{ &newer, &toYou }, "the same type to another player is held too");
}

static void TestPendingDeals() {
	for (const std::uint32_t type : { DEAL, DEMAND }) {
		Request deal = Make(type, AI, AGENT);

		Start({ { AI, AGENT } });
		g_request(&deal);
		CloseSessionsAndUpdate();
		Check(g_sent == Requests{ &deal }, "a held deal goes out while it is pending");

		Start({ { AI, AGENT } });
		g_request(&deal);
		g_dealPending = false;
		CloseSessionsAndUpdate();
		Check(g_sent.empty() && g_deleted == Requests{ &deal }, "a deal that is no longer pending is dropped");
	}

	Request warning = Make(WARNING, AI, AGENT);

	Start({ { AI, AGENT } });
	g_dealPending = false;
	g_request(&warning);
	CloseSessionsAndUpdate();
	Check(g_sent == Requests{ &warning }, "a warning needs no deal");
}

static void TestRefused() {
	Request comment = Make(WARNING, AI, AGENT);
	Request yours = Make(DEAL, YOU, AI);
	Request agents = Make(DEAL, AGENT, YOU);
	Request betweenAis = Make(DEAL, AI, OTHER_AI);

	Start({ { AI, AGENT }, { YOU, AI }, { AGENT, YOU }, { AI, OTHER_AI } });

	for (const std::uint32_t after : AGENDA_COMMENTS) Check(!RequestFrom(after, &comment), "the game refuses an agenda comment");

	Check(!g_request(&yours) && !g_request(&agents), "the game refuses a request that a human player sends");
	Check(!g_request(&betweenAis), "the game refuses a request to an AI");

	CloseSessionsAndUpdate();
	Check(g_sent.empty(), "none of those go out later");

	Start({ { AI, AGENT } });
	Check(RequestFrom(OTHER_CALLER, &comment), "the same request from another caller is held");
}

int wmain(int, wchar_t**) {
	g_game = static_cast<char*>(VirtualAlloc(nullptr, GAME_SIZE, MEM_RESERVE | MEM_COMMIT, PAGE_EXECUTE_READWRITE));

	const std::vector<GameFunction> functions = HeldRequestFunctions(reinterpret_cast<HMODULE>(g_game));
	const GameFunction& request = *std::ranges::find(functions, REQUEST_SESSION, &GameFunction::offset);
	const GameFunction& update = *std::ranges::find(functions, UPDATE_SESSIONS, &GameFunction::offset);

	*request.original = reinterpret_cast<void*>(&GameRequestSession);
	*update.original = reinterpret_cast<void*>(&GameUpdateSessions);
	g_request = reinterpret_cast<bool (*)(Request*)>(request.replacement);
	g_update = reinterpret_cast<void (*)()>(update.replacement);

	WriteJump(g_game + 0x185400, reinterpret_cast<void*>(&GameFindSession));
	WriteJump(g_game + 0x58ab20, reinterpret_cast<void*>(&GameHasPendingDeal));
	WriteJump(g_game + 0x44f00, reinterpret_cast<void*>(&GameGetPlayer));
	WriteJump(g_game + 0x2f9830, reinterpret_cast<void*>(&GameIsHuman));
	WriteJump(g_game + FREE_SPACE, request.replacement);

	for (const std::uint32_t after : { AGENDA_COMMENTS[0], AGENDA_COMMENTS[1], OTHER_CALLER }) WriteCaller(g_game + after, g_game + FREE_SPACE);

	g_update();
	Check(g_updates == 1, "the game's own update runs with nothing held");

	TestHold();
	TestOrder();
	TestSameType();
	TestPendingDeals();
	TestRefused();

	return g_failures;
}
