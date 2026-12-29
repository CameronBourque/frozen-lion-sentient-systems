# Held requests

Keep the requests that need the local seat until the switch to their agent. Part of [phase 4](README.md).

The rules are in [architecture.md](../../design/architecture.md#held-requests). This step tests them with a switch from the tuner. The [agents' turn ends](agent-turn-ends.md) add the mod's own.

## Tasks

1. **Records.** Keep the turn of the last end turn and of the last vote for each player, so that one agent's end turn or vote doesn't refuse the next agent's. Commit: `fix(core): keep each player's end turn and vote apart`.
2. **Bridge.** Read `held` in an action's result, and return a held peace at once from `waitForPeace`. Say in the tools' descriptions what `held` means. This comes before the hold, so that an agent never reads a held war as begun. Commit: `feat(core): tell the agent that a request is held`.
3. **Core.** When the agent isn't the local player, pass an end turn, and a war or a peace with a major civ, to the agent players mod after their checks. A held result opens no [watch](../../design/core/mod/actions/changes.md), since nothing changes until the switch.

   Add the function that sends a held request. It runs the action again, except for an end turn, which skips the checks. Commit: `feat(core): hold requests that need the local seat`.
4. **Concert.** Hold a rock band's concert too. The band keeps its moves until the switch, so leave a unit with a held concert out of the units that need orders. Commit: `feat(core): hold a rock band's concert`.
5. **Agent players mod.** Keep each agent's held requests in order, once each, and send them on request with the end turn last. Commit: `feat(agents): keep each agent's held requests`.

## Done when

While you're the local player, an agent's war returns `held: true` and doesn't begin, and its end turn leaves your turn active. After a switch from the tuner, the held requests go out in order. Both agents can vote in one World Congress session.

## Record

- [design/core/mod/actions/README.md](../../design/core/mod/actions/README.md#results): `held` in the results.
- [design/core/mod/actions/turn.md](../../design/core/mod/actions/turn.md) and [deals.md](../../design/core/mod/actions/deals.md): the held end turn and peace as built.
