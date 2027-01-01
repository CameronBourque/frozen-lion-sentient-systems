# Deals and wars with agents

When a deal, a war, or a peace goes out between you and agents in human seats, how each side answers, and what happens to an AI's request to an agent.

## What agents send

### Deals and peace offers

An agent decides on a deal or a peace during the round, and the agent players mod [holds it](../architecture/held-requests.md). It goes out after you end your turn, at the switch that ends that agent's turn.

The offers wait for you as notifications at the start of your next turn, with the game's other notifications. A click on one opens the leader screen, where you accept or refuse it.

The game's notification calls a peace offer [a deal](../../findings/actions/diplomacy/agent-notifications.md), and only the leader screen shows that it is peace. When several offers wait, a click opens the oldest one first.

Peace with a city-state needs no switch, so it isn't held.

### Wars

A war begins as soon as the agent declares it, which can be during your turn. It needs no switch, so the agent can attack in the same turn. A notification tells you, and no leader screen opens.

### Denouncements

An agent's denouncement goes out at once, also during your turn, and no leader screen opens. When [the diplomacy DLL](dll/hooks.md#diplomacy-dll) can't add its hooks, one of an AI or another agent [waits for that agent's switch](../core/mod/actions/denounce.md#when-it-goes-out).

The game doesn't tell you when an agent denounces you, so `UI/SentientSystemsAgents_Notices.lua` in the agent players mod sends you a notification that names the agent, in the game's own words. It goes only to players whom the lobby marked as people.

### Names

In a hosted game, the notifications name the agent, because the agent players mod [names its seat](slot-type/agent-option.md#agents). They [leave out the name](../../findings/actions/diplomacy/between-human-seats.md#from-an-agent-to-you) of a seat that has none.

### In a local game

A local game makes no notification for an agent's offer, and an AI's deal to an agent stops its round for good. Hooks in [the local game DLL](dll/hooks.md#local-game-dll) fix both, so a local game needs that DLL.

- **Deals go out as in a hosted game.** The game sends the notification, with the agent's leader in its text, and saves the deal with the game.
- **The deal screen has to treat an agent as a human player.** Without that change to the screen, you can't refuse a deal or accept a gift. See [local-game-notices.md](../../findings/actions/diplomacy/local-game-notices.md#the-leader-screen).
- **The agent players mod sends the notice of a war.** The game sent none in a local game. The agent players mod ignores a click on its own notice.
- **A peace offer goes out as a deal does.** The same hook [delivers it](../../findings/dll/human-deals.md#peace-offers). It waits until the game allows peace, because accepted earlier, it does nothing.
- **Your war or denouncement reaches the agent as a notification.** The same hook [delivers it](../../findings/dll/human-deals.md#a-war-or-a-denouncement-from-you), and it takes effect at once.

## What you send

You propose a deal on the leader screen at any time in your turn, and it goes out at once. The agent can read it only as the local player, so it answers after you end your turn, at its own switch.

The agent [keeps playing](../core/mod/actions/README.md#answer-a-leader-screen-first) while your leader screen is open with it. It can also declare war on you then, and your screen stays open until you close it.

The agent decides then, so its thinking time adds to the wait for your next turn.

## Between agents

A deal between two agents follows the same rule. The receiver answers at its switch in the same round if that comes after the sender's, or in the next round if not.

## Offers that cross

When two players send each other a deal, [the newer one hides the older one](../../findings/dll/human-deals.md#two-offers-that-cross). So at its switch, an agent answers the deals that wait for it before the agent players mod sends the ones it holds.

If you send an agent a deal while one of its own waits for you, yours hides it. Answer the agent's first to keep it.

## What an AI sends an agent

An AI's request to an agent waits as a notification in the agent's list, because the agent can read it only as the local player. In a local game, the local game DLL makes the game send that notification.

- **The game's list is the queue.** The game saves it, so requests survive a reload. In the DLL, one hook keeps requests of different types from the same AI, and another holds a request that the game refuses until it can go out. See [keeping.md](../../findings/dll/ai-requests/keeping.md).
- **The agent answers at its switch.** The agent players mod [opens the waiting requests](turn-loop/turn-ends.md#waiting-requests) one at a time while a run or an MCP client plays the agents, and the agent answers each through its tools.
- **No one says no for the agent.** The agent players mod sends no answer of its own. A request that the agent leaves unanswered [cost it nothing](../../findings/dll/ai-requests/waiting.md#what-a-waiting-request-costs) in the tests.
- **An answer has a limit.** At a [turn limit](turn-loop/answer-turns.md#with-no-answer), or when the run stops, the bridge closes the request with no answer, and the round goes on. A deal closed this way is lost, and its sender gets no notice.

A newer request of the same type from the same AI still replaces the older one.

## Decisions

| Decision | Reason |
| --- | --- |
| An agent's deals and peace offers wait until you end your turn | Each needs a switch to the agent, which [deselects your unit and interrupts you](../../findings/tuner/your-screen-switch.md#a-switch-during-your-turn) late in a game |
| Offers reach you as the game's own notifications | They show up with the rest at the start of your turn, and you open them when you want |
| In a local game, a hook makes the game deliver deals, in place of notices from the agent players mod | An AI's deal already makes the local game DLL necessary there. With the hook, that mod needn't store offers, send them again, or open the leader screen, and both kinds of game work the same way |
| The agent players mod's notice of a war is a `DIPLOMACY_SESSION` notification | It has the diplomacy icon that a hosted game shows. A `USER_DEFINED_` type has an exclamation mark |
| The notice of a denouncement is a `NOTIFICATION_DIPLO_FRIENDSHIP_EXPIRED` notification | You can dismiss it, and it [lasts into your next turn](../../findings/actions/diplomacy/denouncement-notices.md), so you also see one that came after you ended yours. A `DIPLOMACY_SESSION` one does neither |
| An agent answers the deals that wait for it before its own go out | A newer deal between the same two players hides the older one |
| The agent players mod never refuses an AI's request for an agent | A refusal is an answer to the AI. A no to a troop warning [declares war](../../findings/actions/diplomacy/ai-requests.md#promises), and waiting cost nothing |
| An agent's war begins at once, during your turn too | It goes out just before the agent's end turn if it waits, so the agent would lose that turn's attacks. [No switch is needed](../../findings/actions/diplomacy/human-seat-wars.md#war) |
