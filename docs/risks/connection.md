# Connection risks

What could cut the bridge off from the game, or make it act in the wrong place. See the [risks index](README.md).

- **The FireTuner protocol is undocumented, slow, or unstable.** Impact: The whole bridge depends on it. Fallback or mitigation: An agent played [199 turns](../findings/agent-runs/mvp-gate/README.md) through it. Once, the game stopped listening on 4318 after a long session.

  If the tuner fails later, a hook DLL, found through reverse engineering, adds a native socket. Tracked in: [tuner/protocol.md](../findings/tuner/protocol.md#results), [game-api.md](../findings/game-api.md#results), [build-tooling.md](../findings/build-tooling.md#results).
- **The bridge's state list goes stale while the tuner stays connected.** Impact: After a quit to the main menu, the socket stays open and `InGame` is gone. A later load may move states to new indexes.

  Commands then fail or run in the wrong state. Fallback or mitigation: The core mod's `GAME_READY` line drops the bridge's state list after each load, so the next command lists the states again.

  Each command checks its state with `ContextPtr:GetID()`. On `ERR:Invalid Lua State`, the bridge lists the states again. Tracked in: [lua/state-list.md](../findings/lua/state-list.md#state-list-over-a-session).
- **The tuner closes in online games.** Impact: In a game hosted from the game's own Internet screen, agents can't act, and advisors can't read your state.

  Fallback or mitigation: Agents play in **Local** games, and advisors start in single player. A game that the mod hosts [keeps the tuner open](../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans), but no person on another computer has joined one.

  Backups: `Lua.log` as a [read-only channel](../design/advisors.md#open-questions) for advisors, then a hook DLL. Tracked in: [tuner/multiplayer.md](../findings/tuner/multiplayer.md#online).
- **The game property API may not be writable from the needed Lua state.** Impact: Checkpoint IDs depend on it. Fallback or mitigation: A player property. Tracked in: [game-api.md](../findings/game-api.md#game-properties-for-checkpoint-ids), question 1.
