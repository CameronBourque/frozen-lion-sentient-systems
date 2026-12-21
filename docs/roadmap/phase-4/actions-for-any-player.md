# Actions for any player

Make each action refuse when its player isn't the one playing, instead of acting for the wrong player or reporting a dropped request as done. Part of [phase 4](README.md).

Every action takes the player ID already. The game carries out a request only for the local player during its turn, and a held-back player is the local player only then. The list is in [findings/lua/computer-slots/requests.md](../../findings/lua/computer-slots/requests.md#what-assumes-the-local-player).

## Tasks

1. **Turn check.** In `SentientSystems_RunAction`, refuse an action when its player isn't the local player, and one other than a session answer when its turn isn't active. Drop the `Game.IsAllowStrategicCommands` checks it replaces. Commit: `fix(core): refuse actions for a player who isn't playing`.
2. **End turn.** Refuse an end turn for a player who isn't the local player, and keep the end turn guard for each player, with tests. Commit: `fix(core): end only the named player's turn`.

The other items on the list belong to other steps: `IsAgentPlayer` to [agent players from the mark](agent-players-from-mark.md), the `IsHuman()` checks in diplomacy to [diplomacy by slot](diplomacy-by-slot.md), and the MCP tools' player to [agent turns in a computer slot](agent-turns-in-computer-slot.md).

## Done when

Tests cover each refusal. A direct call from the tuner for an agent in a computer slot is refused during your turn, and acts during its held-back turn.

The full turn through the MCP tools is checked in [agent turns in a computer slot](agent-turns-in-computer-slot.md), because that step gives the agent its turn.

## Record

- [design/core/mod/actions/README.md](../../design/core/mod/actions/README.md): the rule that an action acts only for the player who is playing.
