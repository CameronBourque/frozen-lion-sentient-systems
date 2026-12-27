# Deals and wars with agents

When a deal, a war, or a peace goes out between you and agents in human seats, how each side answers, and what happens to an AI's request to an agent.

## What agents send

An agent decides on a deal, a war, or a peace during the round, and the agent players mod [holds it](../architecture.md#held-requests). It goes out after you end your turn, at the switch that ends that agent's turn.

- **Deals and peace offers** wait for you as notifications at the start of your next turn, with the game's other notifications. A click on one opens the leader screen, where you accept or refuse it.
- **Wars** begin as your turn ends. The notification only tells you.

In a hosted game, the notifications leave out the agent's name, as [between-human-seats.md](../../findings/actions/diplomacy/between-human-seats.md#from-an-agent-to-you) shows, so the agent players mod must add it.

Peace and war with a city-state need no switch, so they aren't held.

### In a local game

A local game makes no notification for an agent's offer, and an AI's deal to an agent stops its round for good. Hooks in [our DLL](../../findings/dll/README.md) fix both, so a local game needs the DLL.

- **Deals go out as in a hosted game.** The game sends the notification, with the agent's leader in its text, and saves the deal with the game.
- **The deal screen has to treat an agent as a human player.** Without that change to the screen, you can't refuse a deal or accept a gift. See [local-game-notices.md](../../findings/actions/diplomacy/local-game-notices.md#the-leader-screen).
- **The agent players mod sends the notice of a war.** The game sent none in a local game. The agent players mod ignores a click on its own notice.
- **A peace offer waits until the game allows peace.** Accepted earlier, it does nothing.

Peace is a deal too, but no test has sent a peace offer through the hook. If it doesn't arrive, the agent players mod [writes it on your turn](../../findings/actions/diplomacy/local-game-deals.md#a-deal-written-on-the-receivers-turn) instead.

## What you send

You propose a deal on the leader screen at any time in your turn, and it goes out at once. The agent can read it only as the local player, so it answers after you end your turn, at its own switch.

The agent decides then, so its thinking time adds to the wait for your next turn.

## Between agents

A deal between two agents follows the same rule. The receiver answers at its switch in the same round if that comes after the sender's, or in the next round if not.

## Offers that cross

When two players send each other a deal, [the newer one hides the older one](../../findings/dll/human-deals.md#two-offers-that-cross). So at its switch, an agent answers the deals that wait for it before the agent players mod sends the ones it holds.

If you send an agent a deal while one of its own waits for you, yours hides it. Answer the agent's first to keep it.

## What an AI sends an agent

An AI's request to an agent waits as a notification in the agent's list, because the agent can read it only as the local player. In a local game, the DLL makes the game send that notification.

- **The game's list is the queue.** The game saves it, so requests survive a reload. In the DLL, one hook keeps requests of different types from the same AI, and another holds a request that the game refuses until it can go out. See [keeping.md](../../findings/dll/ai-requests/keeping.md).
- **The agent answers at its switch.** The agent players mod opens the waiting requests one at a time, and the agent answers each through its tools.
- **No one says no for the agent.** The agent players mod sends no answer of its own. A request that the agent leaves unanswered [cost it nothing](../../findings/dll/ai-requests/waiting.md#what-a-waiting-request-costs) in the tests.

A newer request of the same type from the same AI still replaces the older one.

## Decisions

| Decision | Reason |
| --- | --- |
| An agent's deals, wars, and peace offers wait until you end your turn | Each needs a switch to the agent, which [deselects your unit and interrupts you](../../findings/tuner/your-screen-switch.md#a-switch-during-your-turn) late in a game |
| Offers reach you as the game's own notifications | They show up with the rest at the start of your turn, and you open them when you want |
| In a local game, a hook makes the game deliver deals, in place of notices from the agent players mod | An AI's deal already makes the DLL necessary there. With the hook, that mod needn't store offers, send them again, or open the leader screen, and both kinds of game work the same way |
| The agent players mod's notice of a war is a `DIPLOMACY_SESSION` notification | It has the diplomacy icon that a hosted game shows. A `USER_DEFINED_` type has an exclamation mark |
| An agent answers the deals that wait for it before its own go out | A newer deal between the same two players hides the older one |
| The agent players mod never refuses an AI's request for an agent | A refusal is an answer to the AI. A no to a troop warning [declares war](../../findings/actions/diplomacy/ai-requests.md#promises), and waiting cost nothing |
| An agent can't declare war during your turn | The war would need the same switch |
