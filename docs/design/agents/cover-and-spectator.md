# Cover card and spectator mode

What a human sees while agents play. When a human is in the game, a card hides the map during agent turns. In agent-only games, spectator mode lets you watch.

## Cover card

When a human plays in the game, a full-screen card covers the map during each agent turn. It shows text such as "Montezuma is thinking" and one status line.

The agent plays under it through the API. The card is mandatory in that case, because a few seconds of an agent's view show you its unit positions.

When an agent plays a computer slot, the hold-back handler makes it the human player for its turn, and the view follows it: the fog, flags, banners, top panel, and notifications are the agent's.

So the card must cover the whole screen from the switch to the agent until the switch back to you, including the seconds the game pauses at each switch.

Your own screen may be able to stay up instead. A second call keeps the fog of war and the minimap with you, and an override keeps the panels, with problems left to solve.

See [findings/lua/computer-slots/own-panels.md](../../findings/lua/computer-slots/own-panels.md#what-we-know-now) and [your UI during agent turns](../../roadmap/phase-4/your-ui-during-agent-turns.md), which decides whether the card is needed.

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
| Cover card during agent turns when a human plays | An agent's view would show you its positions |
| Spectator mode only in agent-only games | Same reason |
