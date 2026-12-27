# AI requests in the DLL

Turn an AI's request to an agent into a notification, so that a local game's round goes on. Part of [phase 4](README.md).

## Tasks

1. **Round.** Add the check of the game's bytes, and [the hook on the game mode](../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on). Commit: `feat(agents): let a local round go on after an AI's request`.
2. **Replaced requests.** Add [the hook that keeps a request](../../findings/dll/ai-requests/keeping.md#a-replaced-notification) when one of another type comes from the same AI. Commit: `feat(agents): keep each type of AI request`.
3. **Refused requests.** Add [the hooks that hold a request](../../findings/dll/ai-requests/keeping.md#a-refused-request) while a session is open. Test the queue of held requests outside the game. Commit: `feat(agents): hold an AI request that the game refuses`.

## Done when

Over 5 rounds of a late local game, each AI request to an agent in `DiplomacyManager.csv` has its notification, and no round stops. With one wrong byte, the DLL hooks nothing and the game plays on.

## Record

- [design/agents/dll.md](../../design/agents/dll.md#what-it-does): the hooks as built.
