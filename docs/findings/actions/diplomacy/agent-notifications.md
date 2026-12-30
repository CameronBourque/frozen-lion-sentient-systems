# Notifications of an agent's wars and peace

Status: confirmed. In a hosted game with Gathering Storm, the notifications of an agent's war, denouncement, peace offer, and peace all named the agent. A click on the peace offer opened a leader screen that accepted it.

What you are told when an agent in a human seat declares war, denounces you, or offers you peace, and what a click does. The words of the denouncement are the mod's choice, in [denouncement-notices.md](denouncement-notices.md).

## Questions

1. Does refusing a peace offer on the leader screen work as it does [for a deal](between-human-seats.md#from-an-agent-to-you)? Only accepting was tested.

## What we know now

Player 0 was you, and agents 1 and 2 were in human seats that the agent players mod had named. Confirmed on Windows, 2026-12-30.

- **Every notification names the agent**, with the [name of its seat](../../tuner/player-names.md#changing-a-name-in-a-running-game).
- **Wars and denouncements reach you during your turn.** They were listed within 2 s, no leader screen opened, and your turn stayed active.
- **You also hear of an agent's war on an AI you have met.** No notification came for its denouncement of an AI or another agent.
- **A peace offer doesn't say that it is one.** It reads "Deal Proposed", as any deal does. The leader screen then shows **Make Peace** on both sides, with **Accept Deal** and **Refuse Deal**.
- **Offers share one icon, and a click opens the oldest.** With an AI's delegation waiting too, a click opened the delegation. The peace offer stayed, and the next click opened it.
- **Accepting ends the war and closes the screen.** Within 3 s the war was over, and a `NOTIFICATION_MAKE_PEACE` told you so.
- **A click on a denouncement opens nothing.** It stayed listed until it was dismissed.

## Method

1. Host a game with two marked agents, as [multiplayer.md](../../tuner/multiplayer.md#method) says, with the agent players mod on. Let the players meet with `SetHasMet` in `GameCore_Tuner`.
2. During your turn, call `SentientSystems_DeclareWar(1, 0, "SURPRISE_WAR")`, `SentientSystems_Denounce(2, 0)`, and `SentientSystems_Denounce(2, 3)` in `SentientSystemsCore_UI`. After 2 s, list your notifications.
3. End each round with `SentientSystems_EndTurn(id, true)` for both agents, then for you. Call `SentientSystems_ProposePeace(1, 0)` each turn until it is held.
4. On the next turn, click the offer. In `NotificationPanel`, call `TryActivate` of the entry's `m_kHandlers` with the entry from `GetNotificationEntry(0, id)`.
5. In `DiplomacyDealView`, read the buttons, then call `OnProposeOrAcceptDeal()`, which **Accept Deal** calls.

The clicks were these calls, not the mouse. The core and agent players mods' newest files were sent by hand, since the game had started before they were added.

## Results

| What the agent did | Type | Title | Text | You can dismiss it |
| --- | --- | --- | --- | --- |
| Surprise war on you | `NOTIFICATION_DECLARE_WAR` | Declaration of War | Qin (Mandate of Heaven) has declared war on (your name). | Yes |
| Formal war on you, 9 turns after denouncing you | `NOTIFICATION_DECLARE_WAR` | Declaration of War | Philip II has declared war on (your name). | Yes |
| Formal war on an AI | `NOTIFICATION_DECLARE_WAR` | Declaration of War | Philip II has declared war on Saladin (Sultan). | Yes |
| Denounced you | `NOTIFICATION_DIPLO_FRIENDSHIP_EXPIRED`, from the mod | You have been Denounced | Philip II has denounced your civilization. | Yes |
| Offered peace | `NOTIFICATION_DIPLOMACY_SESSION` | Deal Proposed | Qin (Mandate of Heaven) has proposed a deal. | No |
| Peace, after you accepted | `NOTIFICATION_MAKE_PEACE` | Negotiated Peace | Qin (Mandate of Heaven) has made peace with (your name). | Yes |

The formal war gave you 100 grievances. The peace went out 8 turns after the war. A held peace that the game no longer allowed gave agent 2 a `requestFailed` event with the game's reason.

Date checked: running game on Windows on 2026-12-30.
