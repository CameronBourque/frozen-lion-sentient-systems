# Deals and wars with agents

When a deal, a war, or a peace goes out between you and agents in human seats, and how each side answers.

## What agents send

An agent decides on a deal, a war, or a peace during the round, and the core mod holds it. It goes out after you end your turn, at the switch that ends that agent's turn.

- **Deals and peace offers** wait for you as notifications at the start of your next turn, with the game's other notifications. A click on one opens the leader screen, where you accept or refuse it.
- **Wars** begin as your turn ends. The notification only tells you.

The game leaves the agent's name out of these notifications, as [between-human-seats.md](../../findings/actions/diplomacy/between-human-seats.md#from-an-agent-to-you) shows, so the core mod must add it.

Peace and war with a city-state need no switch, so they aren't held.

### In a local game

The game makes none of these notifications in a local game, so the core mod makes them, as [local-game-notices.md](../../findings/actions/diplomacy/local-game-notices.md) shows.

- **Each offer stays in the core mod until you answer it.** The game removes the notifications when your next turn begins and when you open an offer. The core mod sends the unanswered ones again at the start of your turn and after each answer.
- **A click writes the deal and opens the leader screen.** The core mod handles the click on its own notifications, and leaves the game's to the game.
- **The deal screen treats an agent as a human player.** Without that change, you can't refuse a deal or accept a gift.
- **A peace offer waits until the game allows peace.** Accepted earlier, it does nothing.

## What you send

You propose a deal on the leader screen at any time in your turn, and it goes out at once. The agent can read it only as the local player, so it answers after you end your turn, at its own switch.

The agent decides then, so its thinking time adds to the wait for your next turn.

## Between agents

A deal between two agents follows the same rule. The receiver answers at its switch in the same round if that comes after the sender's, or in the next round if not.

## Decisions

| Decision | Reason |
| --- | --- |
| An agent's deals, wars, and peace offers wait until you end your turn | Each needs a switch to the agent, which [deselects your unit and interrupts you](../../findings/tuner/your-screen-switch.md#a-switch-during-your-turn) late in a game |
| Offers reach you as the game's own notifications | They show up with the rest at the start of your turn, and you open them when you want |
| In a local game, the core mod sends the game's `DIPLOMACY_SESSION` type | It has the diplomacy icon that a hosted game shows. A `USER_DEFINED_` type has an exclamation mark |
| An agent can't declare war during your turn | The war would need the same switch |
