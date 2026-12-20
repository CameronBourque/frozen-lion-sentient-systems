# Actions for any player

Make each action act for the agent player it names, not the local player. Part of [phase 4](README.md).

The list of actions to fix comes from [requests-for-another-player.md](requests-for-another-player.md).

## Tasks

1. **Unit and city actions.** Fix the unit and city actions on the list to use the agent's player ID, with tests. Commit: `fix(core): act for the named player in unit and city actions`.
2. **Empire actions.** Fix the other actions on the list the same way. Commit: `fix(core): act for the named player in empire actions`.
3. **Reads.** Fix any state, choice, or tree read that uses `Game.GetLocalPlayer()` for the agent, with tests. Commit: `fix(core): read the state for the named player`.

## Done when

An agent in a computer slot plays a full turn through the MCP tools, and no action or read uses the local player.

## Record

- [design/core/mod/actions/README.md](../../design/core/mod/actions/README.md): the rule that every action takes the player ID.
