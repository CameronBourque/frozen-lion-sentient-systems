# Architecture

An agent action passes through a chain of hops between the model and the game engine. A model reads the game and acts in it only through core, which is the core mod and the bridge.

## Hops

This project builds the boxes with a solid border. The dashed boxes already exist.

&#91;embedded content: Architecture and the hops from agent to game\]

The numbers in the diagram match these hops:

1. The agent loop sends the model a prompt with the state, memory, and personality. The model returns tool calls, each with a `reason`.
2. The agent loop passes each tool call to the MCP server.
3. The MCP server turns the call into a Lua command for the tuner client.
4. The tuner client sends the Lua over the FireTuner socket.
5. The game runs the Lua in the core mod's action API.
6. The action API calls the game's own request function. The engine applies the action if it is legal.

## Turn signal

The turn signal runs the other way. At turn start, the core mod prints a tagged line. The socket carries it to the tuner client, and the tuner client starts the agent loop for that player.

## Core boundary

Only core talks to the bridge, reads game state for a model, and runs a model's actions. The agent players mod and the advisors mod use the core API for those, and never call FireTuner.

A feature mod may call game Lua for its own screens, game setup, and turn handling. The [lobby](agents/slot-type/agent-option.md) of the agent players mod does.

With that boundary, the feature mods stay independent, and moving a feature into core takes a small refactor. The advisors mod will have an advisor module in the bridge next to the agent loop.

A feature moves into core when a second mod needs it. It does not move because a mod might need it later.

## Player list

The player list holds the IDs of the players that the bridge plays. Core reads it and never guesses who is an agent, so it leaves your popups and your turn alone unless your seat is on the list or the bridge [claims it](#seat-claim).

- **The agent players mod sets the list.** Its UI script reads the [marks](agents/slot-type/agent-option.md) on each load, and sets the list before the first turn event. A list set too late would make the bridge play your turn.
- **Core reads the list at each check.** It keeps no copy, so a load can't leave an old one behind.
- **A game with only people gets an empty list.** Any mark makes the agent players mod set the list, even when no seat is an agent's. With no marks at all, it sets none.
- **With no list and no seat claim, no player is an agent player.** You can play alone, or with advisors, while the core mod is on.

The two mods share the list, and the functions for held requests, in one table, `ExposedMembers.SentientSystems`. Its `agentPlayers` is the list, an array of player IDs. The game [keeps `ExposedMembers`](../findings/lua/contexts.md#what-two-mods-share) from one game to the next, even after a mod is turned off, so these rules keep an old list out:

- **Core's gameplay script makes a new table on each load.** A list from an earlier game is then gone. The script [loads before core's UI script](../findings/lua/script-load-order.md#what-we-know-now), which adds to the table.
- **The agent players mod's UI script loads after core's.** A `LoadOrder` in its `.modinfo` sets this.

## Seat claim

In single player no mod sets a player list, so the bridge tells core that it plays your seat. One agent in single player then needs only core. Core counts the local player as an agent player while the claim is set and there is no list.

- **The agent players mod reads it.** It [opens requests](agents/turn-loop/turn-ends.md#waiting-requests) only during a claim.
- **The claim is not on the list.** Core's UI script keeps it, set by `SentientSystems_SetSeatClaim()`, and a list always wins over it. So the bridge can't change what the lobby set.
- **A run claims the seat from its start to its stop.** Each connect sets the claim if a run goes on, and clears it if none does. A claim left by a bridge that crashed ends there.
- **An MCP client claims the seat with each action.** The claim ends when the connection leaves MCP or the bridge exits. A read claims nothing, because an advisor reads too.
- **A load clears the claim.** Each load runs core's UI script again. The next connect sets the claim again for a run, and the next action does for an MCP client.

If you take over from an MCP client by hand, your popups keep closing until you leave the MCP connection. A [checkbox in the game](../roadmap/phase-6/README.md#setup-spectating-and-release) is planned for that.

## Held requests

Most of an agent's orders act while you're the local player. Some act only while the agent is: its end turn, a rock band's concert, and a deal or a peace with a major civ. The agent players mod holds those until its switch to the agent.

A war isn't held. It [begins at once](agents/deals-and-wars.md#wars).

1. The agent calls a tool, and core runs the action's checks. A request that the game doesn't allow fails at once with its reason.
2. If the agent isn't the local player, core passes the action's name and arguments to the agent players mod's `holdRequest`. The action returns ok with `held: true`.
3. After you end your turn, the agent players mod [switches to the agent](agents/turn-loop/turn-ends.md). The agent first answers [the deals and requests that wait for it](agents/deals-and-wars.md#offers-that-cross).
4. The agent players mod sends each held request with core's `sendHeldRequest`, in the order it came, with the end turn last.

`sendHeldRequest` and `holdRequest` are in the [shared table](#player-list) and take the action's name, the player ID, and the action's other arguments. `Scripts/SentientSystemsCore_Held.lua` in the core mod holds and sends.

`UI/SentientSystemsAgents_HeldRequests.lua` in the agent players mod keeps a list for each agent, and `SentientSystems_SendHeldRequests(playerID)` there empties one agent's list and sends it.

The end turn isn't on the list. The file keeps the round it was for, and `SentientSystems_SendEndTurn(playerID)` sends it.

These rules apply to them:

- **Core checks a held request again before it sends it.** The game may have changed since the agent called the tool. When a check fails, the request doesn't go out, and `sendHeldRequest` returns the reason. The agent players mod logs it, until [a later step](../roadmap/phase-4/agent-wars.md) adds it to the agent's events.
- **An end turn isn't checked again.** A blocker that came up since then would refuse it, and the round would wait for good.
- **Core never sends for a player who isn't in the seat.** A request sent before the switch is held again, so an agent's end turn can't end yours.
- **A repeated request is held once.** Otherwise the second peace offer to an AI would fail, because the first one ended the war. Core keeps a note of each held request until it sends it, and passes on only a new one. So the agent players mod must send every request it takes.
- **With no agent players mod, core sends every request at once.** One agent in single player is always the local player.
- **Held requests don't save with the game.** An agent whose turn is still active after a load gets its turn signal again, and decides again.
- **The hold prints nothing.** A line printed inside an action [breaks its reply](../findings/agent-runs/beside-you.md#what-we-know-now).

### Actions beside you

Core calls `noteAction()`, in the [shared table](#player-list), before each action that it runs or sends. An agent's order can begin your turn again after you end it, and the agent players mod then [ends it again](agents/turn-loop/turn-ends.md#your-turn). With no such function, core only runs the action.

### Agents that are done

An agent is done with a round when the agent players mod holds its end turn, or has already sent it. A game turn has one round, and a second when a [World Congress meets](agents/turn-loop/turn-ends.md#a-world-congress-session). The agent has nothing left to decide, but its turn can still be active, or [begin again](../findings/tuner/turns/late-turn-ends.md#what-we-know-now).

Core asks before it prints a turn signal, with `isTurnDone(playerID)` in the [shared table](#player-list), and prints none for an agent that is done. A [session signal](core/mod/lines.md#session-signal) still goes out at its switch. With no such function, as in single player, no agent is done early and core prints every signal.

## Decisions

| Decision | Reason |
| --- | --- |
| A model's reads and actions go through core only | Both feature mods need them, and the visibility checks and failure reasons stay in one place |
| A feature mod calls game Lua for its own screens, game setup, and turn handling | No other mod needs them. A rule that kept all game Lua in core would put every feature there |
| Core holds a request where it would send it, after the checks | An agent hears of a request that can't work while it can still choose another. The end turn after a vote takes the same path, so it's held too |
| The agent players mod keeps the lists, not core | It makes the switches, so it knows when each agent's requests can go out. Core needs no idea of a switch |
| The agent players mod tells core which players the bridge plays | Core runs without the feature mods, and a change to the lobby or the marks leaves core alone |
| With no list and no seat claim, no player is an agent player | Core can't tell a person in single player from an agent. A guess closes that person's popups and lets a run take their seat |
| In single player, the start of a run names the agent | You start a run to have your seat played, so you need no lobby and no second mod |
| The bridge's claim is apart from the player list | With both in one list, core would have to track who added a seat, or a stop could erase what the lobby set |
| An MCP client's claim lasts until the connection ends, not until its turn ends | Popups also open during the AI turns, and some of them hold up the game until they close |
| Core makes the shared table, not the agent players mod | Core is the one mod that's always on. A mod that's turned off can't clear what it left |
| Core's gameplay script makes it, not its UI script | It loads first, so both scripts share one table |
| The agent players mod holds an agent's requests, not core | Only agents beside you need a hold. Core would otherwise have to know about your turn and the switches |
| The agent players mod says when an agent is done, not core or the bridge | It ends the turn, so it knows whether it will end it again. A model that played the turn again could have its late `end_turn` held for the next turn, which would then end unplayed |
| Core tells of each action, not only of those that send the game a request | Core can't tell which request will begin your turn again. A note too many changes nothing unless your turn begins again |
| The bridge doesn't hold them | Every switch would depend on the tuner, and the seat has to be [set back in the same call](../findings/tuner/human-seats.md#what-we-know-now) as the switch |
| Core checks a request both when the agent asks and when it goes out | The first check lets the agent decide again in the same turn. The second one catches what changed since |
| Move a feature into core when a second mod needs it | No speculative shared code |
| Use FireTuner as the bridge channel | Civ VI Lua has no sockets, and there is no gameplay DLL source |
| A DLL of our own only for a gap that Lua can't fill | An AI's deal to an agent [stops a local game's round](../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play), and no Lua call freed it. A DLL can crash the game, so everything else stays in Lua and the bridge |
| No code from other Civ VI DLL mods or loaders | The DLL stays ours to license and change |
| Event-driven turn tracking from the start | No polling phase to replace later |
