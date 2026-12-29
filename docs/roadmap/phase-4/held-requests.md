# Held requests

Keep the requests that need the local seat until the switch to their agent. Part of [phase 4](README.md).

The rules are in [architecture.md](../../design/architecture.md#held-requests). This step tests them with a switch from the tuner. The [agents' turn ends](agent-turn-ends.md) add the mod's own.

## Tasks

1. **Records.** Keep the turn of the last end turn and of the last vote for each player, so that one agent's end turn or vote doesn't refuse the next agent's. Commit: `fix(core): keep each player's end turn and vote apart`.
2. **Bridge.** Read `held` in an action's result, and return a held peace at once from `waitForPeace`. Say in the tools' descriptions what `held` means. This comes before the hold, so that an agent never reads a held peace as sent. Commit: `feat(core): tell the agent that a request is held`.
3. **Wars.** Send every war as the player operation that [needs no switch](../../findings/actions/diplomacy/human-seat-wars.md#war), so that none is held. Commit: `feat(core): start an agent's war on the turn it declares it`.
4. **Core.** When the agent isn't the local player, pass an end turn, and a peace with a major civ, to the agent players mod after their checks. A held result opens no [watch](../../design/core/mod/actions/changes.md), since nothing changes until the switch.

   Add the function that sends a held request. It runs the action again, except for an end turn, which skips the checks. Commit: `feat(core): hold requests that need the local seat`.
5. **Concert.** Hold a rock band's concert too. The band keeps its moves until the switch, so leave a unit with a held concert out of the units that need orders. Commit: `feat(core): hold a rock band's concert`.
6. **Agent players mod.** Keep each agent's held requests in order, and send every one of them on request, with the end turn last. Core passes each on once. Empty the list before sending, since core can hold a request again. Commit: `feat(agents): keep each agent's held requests`.
7. **Wait between requests.** A held request right after a held peace is [refused and lost](../../findings/actions/held-requests.md#what-we-know-now). Send one request per batch of game events, with the end turn last. Answer the finding's two questions with a peace to an AI. Commit: `fix(agents): wait for a held peace before the next request`.

## Done when

While you're the local player, an agent's war begins at once. Its peace offer returns `held: true` and doesn't go out, and its end turn leaves your turn active. After a switch from the tuner, the held requests go out in order. Both agents can vote in one World Congress session.

The [live check](../../findings/actions/held-requests.md) passed on 2026-12-29, except for a request right after a peace. Task 7 covers that.

## Record

- [design/core/mod/actions/README.md](../../design/core/mod/actions/README.md#results): `held` in the results.
- [design/core/mod/actions/turn.md](../../design/core/mod/actions/turn.md) and [deals.md](../../design/core/mod/actions/deals.md): the held end turn and peace as built.
