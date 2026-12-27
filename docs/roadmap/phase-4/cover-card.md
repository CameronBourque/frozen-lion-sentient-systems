# Cover card

Cover the map with a full-screen card during each agent turn while a human plays. Part of [phase 4](README.md).

The design is in [cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card).

## Tasks

1. **Card.** Add the card's UI context to the agent players mod, with the leader's name, such as "Montezuma is thinking", and one status line. Commit: `feat(agents): add the cover card`.
2. **Show and hide.** Show the card when an agent turn starts and a human is in the game, and hide it when the agent ends its turn or the run stops. Commit: `feat(agents): cover the map during agent turns`.
3. **Status line.** Let the bridge set the card's status line, such as the agent's current action, in the way that [in-game-bridge-window.md](in-game-bridge-window.md) found. Commit: `feat(agents): show the agent's status on the cover card`.

## Done when

During each agent turn, the card hides the map and shows the agent's status, and it is gone when your turn starts, after a stop, and after a reload.

## Record

- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card): the card as built.
