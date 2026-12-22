# Actions for the playing player

Make every action refuse when its player isn't the one playing, instead of acting for the wrong player or reporting a dropped request as done. Part of [phase 4](README.md).

Every action takes the player ID already, and runs through `SentientSystems_RunAction`. The game carries out a request only for the local player during its turn, and a held-back player is the local player only then. See [findings/lua/computer-slots/requests.md](../../findings/lua/computer-slots/requests.md#what-assumes-the-local-player).

## Tasks

1. **Guard.** In `SentientSystems_RunAction`, refuse an action when its player isn't the local player. Refuse one outside `SESSION_ACTIONS` when the player's turn isn't active.

   An agent answers a leader screen or a deal during the AI turns, so session answers skip the turn check. Remove the `Game.IsAllowStrategicCommands` checks for policies, governments, and the unlock, which the guard replaces. Commit: `fix(core): refuse actions for players who aren't playing`.
2. **Votes for every agent.** In `SentientSystemsCore_ActionsWorldCongress.lua`, keep `votedTurn` for each player, so that a second agent can vote on the same turn. The guard stops an agent's vote from ending your turn.

   Both happened in [human-seat-choices.md](../../findings/actions/human-seat-choices.md#votes-in-a-session). Commit: `fix(core): let every agent vote in the same session`.

The guard also fixes the end turn, which ends the local player's turn whoever is named. Its check for a second end turn stays as it is, because `AGENT_TURN` resets it at each agent's turn.

The other items on the list aren't actions, and belong to other steps: `IsAgentPlayer` to [agent players from the mark](agent-players-from-mark.md), the `IsHuman()` checks in diplomacy to [leader screens in a computer slot](computer-slot-leader-screens.md), and the MCP tools' player to [agent turns in a computer slot](agent-turns-in-computer-slot.md).

## Done when

Lua tests cover two players' votes on one turn, and the refusal for a player who isn't the local player, for one whose turn isn't active, and a session answer outside the turn. A direct call from the tuner for a held-back player is refused during your turn, and acts during its own.

The full turn through the MCP tools is checked in [agent turns in a computer slot](agent-turns-in-computer-slot.md), because that step gives the agent its turn.

## Record

- [design/core/mod/actions/README.md](../../design/core/mod/actions/README.md): the rule that an action acts only for the player who is playing.
