# AI requests in the DLL

Build the local game DLL, and turn an AI's request to an agent into a notification, so that a local game's round goes on. Part of [phase 4](README.md).

The local game DLL is [apart from the diplomacy DLL](../../design/agents/dll/hooks.md#decisions), and loads only when Lua asks. In this step, ask from the tuner. The [DLL in local games](dll-in-local-games.md) has the mod ask.

## Tasks

1. **The DLL.** Build the local game DLL as a second target in `packages/agents/dll/CMakeLists.txt`, with the shared code that checks the game's bytes and adds hooks. It checks the functions that the next task needs, and hooks none yet.

   Add [the action type that loads it](../../design/agents/dll/hooks.md#status) to the diplomacy DLL, and the Lua function that sends it. Test a missing DLL, a wrong hash, and a repeated call outside the game. Commit: `feat(agents): load a DLL for local games`.
2. **Round.** Add [the hook on the game mode](../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on). Check that hooks can go in from a Lua call. Commit: `feat(agents): let a local round go on after an AI's request`.
3. **Replaced requests.** Add [the hook that keeps a request](../../findings/dll/ai-requests/keeping.md#a-replaced-notification) when one of another type comes from the same AI. Commit: `feat(agents): keep each type of AI request`.
4. **Refused requests.** Add [the hooks that hold a request](../../findings/dll/ai-requests/keeping.md#a-refused-request) while a session is open. Test the queue of held requests outside the game. Commit: `feat(agents): hold an AI request that the game refuses`.

## Done when

Over 5 rounds of a late local game, each AI request to an agent in `DiplomacyManager.csv` has its notification, and no round stops. With one wrong hash, the local game DLL hooks nothing and the game plays on. With that DLL missing, an agent's denouncement still goes out at once.

In a game where Lua doesn't ask, the log shows no local game DLL.

## Record

- [design/agents/dll/hooks.md](../../design/agents/dll/hooks.md#local-game-dll): the hooks as built.
- [findings/dll/loading.md](../../findings/dll/loading.md#what-we-know-now): hooks that go in from a Lua call.
- [findings/dll/ai-requests/hook.md](../../findings/dll/ai-requests/hook.md#results): the rounds with the DLL that the repo builds.
- [findings/dll/ai-requests/keeping.md](../../findings/dll/ai-requests/keeping.md#questions): the requests it keeps, and whether a round stops again as it did on turn 101.
