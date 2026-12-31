# AI requests in the DLL

Build the local game DLL, and turn an AI's request to an agent into a notification, so that a local game's round goes on. Part of [phase 4](README.md).

The local game DLL is [apart from the diplomacy DLL](../../design/agents/dll/hooks.md), so that it can be disabled when it conflicts with another mod.

## Tasks

1. **The DLL.** Build the local game DLL as a second target in `packages/agents/dll/CMakeLists.txt`, with the shared code that checks the game's bytes and adds hooks. The diplomacy DLL loads it last, and works on without it.

   Decide [how it is disabled](../../design/agents/dll/hooks.md#open-questions). Commit: `feat(agents): load a DLL for local games`.
2. **Round.** Add [the hook on the game mode](../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on). Commit: `feat(agents): let a local round go on after an AI's request`.
3. **Replaced requests.** Add [the hook that keeps a request](../../findings/dll/ai-requests/keeping.md#a-replaced-notification) when one of another type comes from the same AI. Commit: `feat(agents): keep each type of AI request`.
4. **Refused requests.** Add [the hooks that hold a request](../../findings/dll/ai-requests/keeping.md#a-refused-request) while a session is open. Test the queue of held requests outside the game. Commit: `feat(agents): hold an AI request that the game refuses`.

## Done when

Over 5 rounds of a late local game, each AI request to an agent in `DiplomacyManager.csv` has its notification, and no round stops. With one wrong byte, the local game DLL hooks nothing and the game plays on. With that DLL disabled or missing, an agent's denouncement still goes out at once.

## Record

- [design/agents/dll/hooks.md](../../design/agents/dll/hooks.md#local-game-dll): the hooks as built, and how the DLL is disabled.
