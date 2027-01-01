# Held requests

The requests of an agent that wait until the switch to it, and how the two mods share them. Part of the [architecture](README.md).

Most of an agent's orders act while you're the local player. Some act only while the agent is: its end turn, a rock band's concert, and a deal or a peace with a major civ. So does a denouncement of anyone but you, when [the diplomacy DLL](../agents/dll/hooks.md#status) can't send it.

The agent players mod holds those until its switch to the agent.

A war isn't held. It [begins at once](../agents/deals-and-wars.md#wars).

1. The agent calls a tool, and core runs the action's checks. A request that the game doesn't allow fails at once with its reason.
2. If the agent isn't the local player, core passes the action's name and arguments to the agent players mod's `holdRequest`. The action returns ok with `held: true`.
3. After you end your turn, the agent players mod [switches to the agent](../agents/turn-loop/turn-ends.md). The agent first answers [the deals and requests that wait for it](../agents/deals-and-wars.md#offers-that-cross).
4. The agent players mod sends each held request with core's `sendHeldRequest`, in the order it came, with the end turn last.

`sendHeldRequest` and `holdRequest` are in the [shared table](agent-players.md#player-list) and take the action's name, the player ID, and the action's other arguments. `Scripts/SentientSystemsCore_Held.lua` in the core mod holds and sends.

`UI/SentientSystemsAgents_HeldRequests.lua` in the agent players mod keeps a list for each agent, and `SentientSystems_SendHeldRequests(playerID)` there empties one agent's list and sends it.

The end turn isn't on the list. The file keeps the round it was for, and `SentientSystems_SendEndTurn(playerID)` sends it.

These rules apply to them:

- **Core checks a held request again before it sends it.** The game may have changed since the agent called the tool. When a check fails, the request doesn't go out, and core adds a `requestFailed` event with the reason to the agent's [events](../core/mod/state.md). The agent reads it on its next turn.
- **A failed end turn goes to the log.** The round can't go on without it, so no agent would read an event. `sendHeldRequest` returns the reason, and the agent players mod prints it.
- **An end turn isn't checked again.** A blocker that came up since then would refuse it, and the round would wait for good.
- **Core never sends for a player who isn't in the seat.** A request sent before the switch is held again, so an agent's end turn can't end yours.
- **A repeated request is held once.** Otherwise the second peace offer to an AI would fail, because the first one ended the war. Core keeps a note of each held request until it sends it, and passes on only a new one. So the agent players mod must send every request on its list.
- **Core keeps no note of an end turn.** An end turn that never goes out would leave its note behind. Core would then pass on none of the agent's later ones, and the round would wait for good.
- **With no agent players mod, core sends every request at once.** One agent in single player is always the local player.
- **Held requests don't save with the game.** An agent whose turn is still active after a load gets its turn signal again, and decides again.
- **The hold prints nothing.** A line printed inside an action [breaks its reply](../../findings/agent-runs/beside-you.md#what-we-know-now).

## Actions beside you

Core calls `noteAction()`, in the [shared table](agent-players.md#player-list), before each action that it runs or sends. An agent's order can begin your turn again after you end it, and the agent players mod then [ends it again](../agents/turn-loop/turn-ends.md#your-turn). With no such function, core only runs the action.

## Agents that are done

An agent is done with a round when the agent players mod holds its end turn, or has already sent it. A game turn has one round, and a second when a [World Congress meets](../agents/turn-loop/turn-ends.md#a-world-congress-session). The agent has nothing left to decide, but its turn can still be active, or [begin again](../../findings/tuner/turns/late-turn-ends.md#what-we-know-now).

Core asks before it prints a turn signal, with `isTurnDone(playerID)` in the [shared table](agent-players.md#player-list), and prints none for an agent that is done. A [session signal](../core/mod/lines/turns.md#session-signal) still goes out at its switch. With no such function, as in single player, no agent is done early and core prints every signal.

## Decisions

| Decision | Reason |
| --- | --- |
| Core holds a request where it would send it, after the checks | An agent hears of a request that can't work while it can still choose another. The end turn after a vote takes the same path, so it's held too |
| The agent players mod keeps the lists, not core | It makes the switches, so it knows when each agent's requests can go out. Core needs no idea of a switch |
| The agent players mod holds an agent's requests, not core | Only agents beside you need a hold. Core would otherwise have to know about your turn and the switches |
| The agent players mod says when an agent is done, not core or the bridge | It ends the turn, so it knows whether it will end it again. A model that played the turn again could have its late `end_turn` held for the next turn, which would then end unplayed |
| Only the agent players mod remembers that an end turn is held | It ties the end turn to its round, so an old one expires by itself. A second note in core could disagree with it |
| Core tells of each action, not only of those that send the game a request | Core can't tell which request will begin your turn again. A note too many changes nothing unless your turn begins again |
| The bridge doesn't hold them | Every switch would depend on the tuner, and the seat has to be [set back in the same call](../../findings/tuner/human-seats.md#what-we-know-now) as the switch |
| Core records a held request that failed, not the agent players mod | Core has the reason, the words for each action, and the agent's events |
| Core checks a request both when the agent asks and when it goes out | The first check lets the agent decide again in the same turn. The second one catches what changed since |
