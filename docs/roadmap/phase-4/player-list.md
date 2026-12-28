# Player list

Pick agent players from the list that the agent players mod sets, not from the human players. Part of [phase 4](README.md).

The rules for the list are in [architecture.md](../../design/architecture.md#player-list). `IsAgentPlayer` in `UI/SentientSystemsCore_UI.lua` decides which players are agent players, and every agent line goes through it. See [lines.md](../../design/core/mod/lines.md#turn-events).

## Tasks

1. **Core.** Make a new shared table when the UI script loads. Make `IsAgentPlayer` read the list in it, and count the human players when there is none. The [single-player agent](single-player-agent.md) step removes that fallback.

   Add Lua tests for a listed player, a human who isn't on the list, an empty list, no list, and a list left from an earlier game. Commit: `feat(core): pick agent players from a list`.
2. **Agent players mod.** Give the UI script a `LoadOrder`, so it loads after core's. Say in the core mod's README that a changed `LoadOrder` needs a restart.

   Say there too that a live reload of core's UI script empties the list, so load a save after one. Raise `CoreRange` to the core version that this pull request releases.

   Set the list from the marks when it loads. Set an empty list when only people have marks, and none when no seat has a mark. Commit: `feat(agents): list the agents that the lobby marks`.
3. **Popups.** Check that the popups and leader screens that the core mod closes for an agent player stay open for you. Commit: `test(core): cover popups for a human who isn't an agent`.

## Done when

In a hosted game with you and two agents, the bridge gets `AGENT_TURN` for both agents and none for you, on turn 1 and after a load. In a hosted game with two people and no agents, it gets none.

A single-player game with no marks still gives your seat to the agent, also right after a hosted game with the agent players mod turned off in between.

## Record

- [design/core/mod/lines.md](../../design/core/mod/lines.md#turn-events): the rule that picks agent players.
- [design/core/mod/README.md](../../design/core/mod/README.md#popups): whose popups the core mod closes.
