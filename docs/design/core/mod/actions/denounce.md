# Denounce action

How the core mod denounces a player for an agent with no leader screen, when it holds the denouncement, and what a refusal says. Part of the [action API](README.md).

`SentientSystems_Denounce(playerID, otherPlayerID)` in `Scripts/Actions/SentientSystemsCore_ActionsDeals.lua` sends the `DENOUNCE` action of `DiplomacyManager`. See [denouncements.md](../../../../findings/actions/diplomacy/denouncements.md#the-call).

## When it goes out

- **At once**, when the agent or the target is the local player, or when the hooks of the [diplomacy DLL](../../../agents/dll/hooks.md#diplomacy-dll) are on. So an agent beside you can denounce anyone during your turn.
- **At the agent's switch**, for any other target while the hooks are off. It is a [held request](../../../architecture/held-requests.md) until then, since the game drops the call. The turns until the wars that it opens count from the switch.

Core asks `canDenounceAnyone()` in the [shared table](../../../architecture/agent-players.md#player-list), where the agent players mod answers with [the DLL's status](../../../agents/dll/hooks.md#status). With no such function, core holds as if the hooks were off.

After it goes out, core calls `noteDenouncement(playerID, otherPlayerID)` in the [shared table](../../../architecture/agent-players.md#player-list), and the agent players mod [tells you](../../../agents/deals-and-wars.md#denouncements). With no such function, core only denounces.

## Refusals

The call checks no rules, and the game's check gives no reasons. So the action first refuses a player not met and a city-state. For any other that the game refuses, `SentientSystems_GetDenounceRefusal` in `Scripts/SentientSystemsCore_DiplomacyRefusals.lua` names each of these that applies:

- **A war** between the two, which the gameplay script answers.
- **A friendship or an alliance.**
- **A denouncement that still counts**, from either side. When it's the other side's, the refusal says that it counts for the agent's wars too.
- **A deal that waits** between the two, and who has to answer it.
- **A ban** on denouncements, for the player or against the other civ, as [for a war](deals.md#declare-war).

With no cause found, it says that the game gives no reason. Like every action, it refuses while [a leader screen waits](README.md#answer-a-leader-screen-first).

On the bridge, the `denounce` spec in `src/actions/diplomacy.ts` declares the call.

## Decisions

| Decision | Reason |
| --- | --- |
| It sends the game's action, not the leader screen's session | A session acts only for the local player, and [left the leader screen open](../../../../findings/actions/diplomacy/denouncements.md#the-call) at a switch |
| A city-state is refused, though the game's check allows it | No screen offers it, and it costs 25 grievances. A city-state takes only a surprise war, which needs no denouncement |
| The action refuses a second denouncement | The game carries it out, with 25 more grievances and no gain |
| The refusal says when the other side's denouncement counts | The agent wants a war, and it can already declare one |
| The tool gives no number of turns for the wait, and points to the state | The number is the game's data, which a mod can change, and the state counts it down |
| Core asks the agent players mod, not the DLL | The DLL is that mod's, and core has no idea of it. The hold is also that mod's, so core needs the answer only when it is there |
| Core tells the agent players mod, and sends no notice itself | Core doesn't know which players are people |
