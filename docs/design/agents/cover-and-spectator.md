# Cover card and spectator mode

What a human sees while agents play. When a human is in the game, a card hides the map during agent turns. In agent-only games, spectator mode lets you watch.

## Cover card

When a human plays in the game, a full-screen card covers the screen whenever an agent is the local player. It shows text such as "Montezuma is thinking" and one status line.

The agent plays under it through the API. The card is mandatory in that case, because a few seconds of an agent's view show you its unit positions.

When an agent plays a computer slot, the hold-back handler makes it the human player for its turn, and the view follows it: the fog, flags, banners, top panel, and notifications are the agent's.

So the card must cover the whole screen from the switch to the agent until the switch back to you, including the seconds the game pauses at each switch.

When agents play human seats, most of their orders act while you're the local player. Nothing of theirs shows on your screen then, so those orders need no card. See [findings/tuner/your-screen.md](../../findings/tuner/your-screen.md#what-we-know-now).

An agent's deal, war, or peace needs a switch to it, as [between-human-seats.md](../../findings/actions/diplomacy/between-human-seats.md#what-we-know-now) and [human-seat-wars.md](../../findings/actions/diplomacy/human-seat-wars.md) say. The card must cover that switch too if it runs during your turn.

At the end of the round, the card goes up when your turn ends, before the first switch, and covers the switches that end the agents' turns. It comes down once your own view is drawn again, which late in a game is about 5 s after the last switch.

Keeping your own screen up can't replace the card. With the fog of war, the panels, and the camera all kept with you, the camera still showed each agent's unit flag for about 0.12 s early in a game.

See [findings/tuner/your-screen-switch.md](../../findings/tuner/your-screen-switch.md#the-fixes).

The card doesn't fix the Government screen, which keeps the last player's policies after a switch, unlike the rest of the view.

The core mod needs a handler on `Events.LocalPlayerChanged` that refreshes it, or you see the agent's policies on your turn. See [findings/lua/computer-slots/second-person.md](../../findings/lua/computer-slots/second-person.md#what-we-know-now).

## Spectator mode

Spectator mode is a game setup option. It unlocks only when every player is an agent. When it is on, the agent pauses between actions and the camera pans to each unit before it moves. When it is off, the agent plays at full speed under the cover card.

## Map reveal

A button switches the view between the full map and the current player's real view. The reveal must change rendering only. Some reveal mods mark tiles as revealed in the player's game data.

That changes gameplay, not only rendering. FireTuner's **Reveal All** is one of them: it writes the player's visibility data, and **Unreveal All** leaves every tile revealed.

See [findings/state/tile-visibility.md](../../findings/state/tile-visibility.md#firetuners-map-reveal). The local observer view is the method to test first. See question 1 in [state/tile-visibility.md](../../findings/state/tile-visibility.md#questions). Test the chosen method before you use it.

## Decisions

| Decision | Reason |
| --- | --- |
| Cover card while an agent is the local player and a human plays | An agent's view would show you its positions |
| No cover card while agents in human seats act with no switch | Nothing of theirs shows on your screen |
| A card, not your own screen kept up | The camera still jumps to the agents' land early in a game, and shows their unit flags |
| Spectator mode only in agent-only games | An agent's view would show you its positions |
