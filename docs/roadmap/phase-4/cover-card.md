# Cover card

Cover the screen between two people, and while an agent is the local player. Only a game with several people has the card. Part of [phase 4](README.md).

The design is in [cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card).

## Tasks

1. **Card.** Add the full-screen card to the agent players mod, with the leader's name. For an agent, it reads "Montezuma is thinking". For a person, it has a **Ready** button. Commit: `feat(agents): add the cover card`.
2. **Show and hide.** In a game with several people, put the card up before each switch, and take it down as the design says. A game with one person never shows it. Commit: `feat(agents): cover the screen between players`.

## Done when

In a recording of 5 rounds with two people and an agent, no frame shows a player's view to someone else. The card isn't left up after a load, a defeat, or a stop of the bridge. A game with one person shows no card.

## Record

- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#cover-card): the card as built.
