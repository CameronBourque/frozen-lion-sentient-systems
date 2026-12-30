# Deal actions

How the core mod answers a deal another player proposes, as the deal screen does, answers a leader screen, declares war, and proposes peace, as the leader screen does. Part of the [action API](README.md).

## Respond to a deal

`SentientSystems_RespondToDeal(playerID, otherPlayerID, accept)` in `Scripts/Actions/SentientSystemsCore_ActionsDeals.lua` answers the deal that the other player has put to the player. See [findings/actions/diplomacy/deals.md](../../../../findings/actions/diplomacy/deals.md#answering-a-deal).

To accept, it copies the incoming deal to the outgoing one and sends it as `ACCEPTED`, as **Accept** does. To reject, it adds the `NEGATIVE` response, as **Refuse** does. Either way, it then closes the session, as the leader screen does when the player leaves it.

A deal is waiting when `SentientSystems_GetProposedDeal` returns one, the same check the state's `proposals` section makes. It is in `Scripts/State/SentientSystemsCore_StateProposals.lua`, which the action file loads.

Its reasons, in order, name no deal waiting from that player, and a deal that is no longer valid, which can only be rejected.

On the bridge, the `respond_to_deal` spec in `src/actions/diplomacy.ts` declares the call.

## Respond to a session

`SentientSystems_RespondToSession(playerID, otherPlayerID, option)` in the same file answers the leader screen the other player has open with the player, such as a request, a promise, or a first meeting. `option` is a key from the state's `sessions` section. See [the options](../../../../findings/actions/diplomacy/sessions.md#the-options).

`CHOICE_EXIT` closes the session, as the leader screen does when the player leaves. Any other key adds the response the screen adds for it: `POSITIVE`, `NEGATIVE`, `RESPONSE_IGNORE`, `REJECTED_PERMANENT` for `CHOICE_STOP_ASKING`, and the key itself for any other.

A response can lead to another statement in the same session, such as the offer after a greeting, and the state then lists it. An AI's reply with only a goodbye closes on its own.

The action checks the answer against `SentientSystems_GetSessionEntry`, the same entry the state lists.

Its reasons, in order, name a session that holds a deal, no session, a queued session, an unknown one, where only `CHOICE_EXIT` works, an option the session doesn't offer, with the ones it does, and a disabled option, with the game's reason.

On the bridge, the `respond_to_session` spec in `src/actions/diplomacy.ts` declares the call.

## Close sessions

`SentientSystems_CloseSessions(playerID)` in the same file closes each session open with the player, a deal's too, and adds no response. It returns the other players in `closed`.

It closes nothing, and returns an empty list, in two cases:

- **The player has a turn to play.** It can answer in that turn. `SentientSystems_HasTurnToPlay` checks this, as it does for the [session signal](../lines.md#session-signal).
- **The player isn't the local player.** Only the local player's sessions can be read.

It is no tool of the agent's. The bridge calls it for a screen that [gets no answer](../../../agents/turn-loop/answer-turns.md#with-no-answer).

## Declare war

`SentientSystems_DeclareWar(playerID, otherPlayerID)` in the same file declares a surprise war. See [declaring war](../../../../findings/actions/diplomacy/war-and-peace.md#declaring-war).

For a major civ and a city-state alike, it sends the `DIPLOMACY_DECLARE_WAR` player operation, which opens no session and no leader screen. The war begins at once, also for [an agent beside you](../../../../findings/actions/diplomacy/human-seat-wars.md#war).

The operation [doesn't check the game's rules](../../../../findings/actions/diplomacy/war-and-peace.md#declaring-war), so the action does.

Its reasons, in order, name a player not met, a player already at war, the game's own reasons from `IsDiplomaticActionValid`, or its own when the game gives none. Like every action, it refuses while [a leader screen waits](README.md#answer-a-leader-screen-first).

On the bridge, the `declare_war` spec in `src/actions/diplomacy.ts` declares the call.

## Propose peace

`SentientSystems_ProposePeace(playerID, otherPlayerID)` in the same file proposes peace. See [proposing peace](../../../../findings/actions/diplomacy/war-and-peace.md#proposing-peace).

For an agent that isn't the local player, peace with a major civ is a [held request](../../../architecture/held-requests.md), and the steps below run after the switch.

For a major civ, it sets the outgoing deal to the leader screen's peace item, asks for a `MAKE_DEAL` session, proposes the deal, and closes the session.

Validating the deal adds what the game puts in a peace, such as an occupied city ceded to the player. For a city-state, it sends the `DIPLOMACY_MAKE_PEACE` player operation.

Its reasons, in order, name a player not met, a player at peace, the game's own reasons for a major civ, or its own when the game gives none, and its own for a city-state that `CanMakePeaceWith` refuses. Like every action, it refuses while a leader screen waits.

An AI answers after the call. The agent's own offers in one call [don't cancel each other](../../../../findings/actions/held-requests.md#what-we-know-now).

On the bridge, the `proposePeace` spec in `src/actions/diplomacy.ts` runs `waitForPeace` in `src/actions/deals.ts`, which sends the call, then reads `SentientSystems_GetPeaceResult` every 250 ms for up to 5 s. It returns ok once the war has ended, and the last result, a failure, when it hasn't.

`waitForPeace` returns a [held](../../../architecture/held-requests.md) proposal's result at once, because no answer can come before the switch.

## Decisions

| Decision | Reason |
| --- | --- |
| The action closes the session | Neither button closes it. While the session is open, the deal stays waiting and the AI turns don't go on |
| A refusal is always the `NEGATIVE` response | It is the screen's own refusal of an AI's deal. `REJECTED_PERMANENT`, for a deal with an unacceptable item, asks the AI to stop proposing it, which is a different choice |
| Accepting a war deal declares the war without a prompt | The screen's prompt asks the player to confirm. The agent confirms by accepting |
| The action answers the whole deal and can't change it | A counter-offer is proposing a deal, which is planned for phase 6 |
| The session action takes an option key, not a response | The key is what the state lists, and the action maps it as the leader screen does, so the agent never needs the game's response names |
| Stop asking needs no confirmation | The leader screen asks the player to confirm. The agent confirms by choosing the option |
| The bridge doesn't wait for the AI's reply to a session | The reply comes in the same session. A goodbye closes on its own and a choice shows in the next state, so the agent reads it there |
| Declaring war is always a surprise war | [A step of phase 4](../../../../roadmap/phase-4/agent-wars.md) adds the other kinds, which the state already lists |
| The state lists the kinds of war that the game allows now, and no reason for the others | Each kind on each player would add a reason to every read. An agent that tries a refused war gets the reason then |
| The state counts down to the wars that a denouncement opens, in place of its turn | [The wait](../../../../findings/actions/diplomacy/kinds-of-war.md#the-rules) is in the game's data, and an agent wouldn't know it from the turn alone |
| The state names the player who has to answer a waiting deal | The deal [blocks every war](../../../../findings/actions/diplomacy/kinds-of-war.md#refusals-with-no-reason) between the two with no reason from the game. The agent can answer its own deal, or wait for the other player |
| A city-state shows only whether war is possible, with its grievances given once | It takes only a surprise war, and the [grievances](../../../../findings/actions/diplomacy/kinds-of-war.md#city-states) are the same for each city-state |
| Every war goes out as the player operation, not the war popup's session | The session acts only for the local player, so an agent beside you would have to wait for its switch and lose that turn's attacks |
| Peace is the game's own peace deal, with nothing added | It keeps the cities the player occupies, which the game cedes to the player. Asking for more is proposing a deal, which is planned for phase 6 |
| The bridge waits for an AI's answer to peace | The answer comes after the call, within a second. A result that waits tells the agent whether the war is over, so it doesn't plan the next move on a guess. An AI that answers after the wait shows in the state |
| The peace action closes its session at once, and refuses while another player's session is open, for a city-state too | An open session holds up the AI turns. A session asked for behind an open one waits, and closing it then cancels it. With a city-state, the AI turns still wait for the answer |
