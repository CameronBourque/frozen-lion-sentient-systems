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

A feature mod may call game Lua for its own screens, game setup, and turn handling. The [lobby](agents/slot-type.md#agent-option) of the agent players mod does.

With that boundary, the feature mods stay independent, and moving a feature into core takes a small refactor. The advisors mod will have an advisor module in the bridge next to the agent loop.

A feature moves into core when a second mod needs it. It does not move because a mod might need it later.

## Player list

The player list holds the IDs of the players that the bridge plays. A feature mod sets it and core reads it, so core knows nothing about the lobby or its marks.

- **The agent players mod sets the list.** Its UI script reads the [marks](agents/slot-type.md#agent-option) on each load, and sets the list before the first turn event. A list set too late would make the bridge play your turn.
- **Core reads the list at each check.** It keeps no copy, so a load can't leave an old one behind.
- **With no list, the human players are the agent players.** One agent in single player then needs only core. The agent players mod sets no list when no seat has a mark.

The two mods share the list, and the functions for held requests, in one table in `ExposedMembers`. The game [keeps `ExposedMembers`](../findings/lua/contexts.md#what-two-mods-share) from one game to the next, even after a mod is turned off, so these rules keep an old list out:

- **Core makes a new, empty table each time its UI script loads.** Without the agent players mod, the table then stays empty, and the human players are the agent players.
- **The agent players mod's UI script loads after core's.** A `LoadOrder` in its `.modinfo` sets this. If it loaded first, core would erase its list.

## Held requests

Most of an agent's orders act while you're the local player. Some act only while the agent is: its end turn, a rock band's concert, and a war, a deal, or a peace with a major civ. The agent players mod holds those until its switch to the agent.

1. The agent calls a tool, and core runs the action's checks. A request that the game doesn't allow fails at once with its reason.
2. If the agent isn't the local player, core passes the action's name and arguments to the agent players mod. The action returns ok with `held: true`.
3. After you end your turn, the agent players mod switches to the agent. The agent first answers [the deals and requests that wait for it](agents/deals-and-wars.md#offers-that-cross).
4. The agent players mod asks core to send each held request in the order it came, with the end turn last.

These rules apply to them:

- **Core checks a held request again before it sends it.** The game may have changed since the agent called the tool. When a check fails, the request doesn't go out, and the agent reads the reason in its events on its next turn.
- **An end turn isn't checked again.** A blocker that came up since then would refuse it, and the round would wait for good.
- **A repeated request is held once.** Otherwise the second war on a player would fail, because the first one began.
- **With no agent players mod, core sends every request at once.** One agent in single player is always the local player.
- **Held requests don't save with the game.** An agent whose turn is still active after a load gets its turn signal again, and decides again.
- **The hold prints nothing.** A line printed inside an action [breaks its reply](../findings/agent-runs/beside-you.md#what-we-know-now).

## Decisions

| Decision | Reason |
| --- | --- |
| A model's reads and actions go through core only | Both feature mods need them, and the visibility checks and failure reasons stay in one place |
| A feature mod calls game Lua for its own screens, game setup, and turn handling | No other mod needs them. A rule that kept all game Lua in core would put every feature there |
| The agent players mod tells core which players the bridge plays | Core runs without the feature mods, and a change to the lobby or the marks leaves core alone |
| Core makes the shared table, not the agent players mod | Core is the one mod that's always on. A mod that's turned off can't clear what it left |
| The agent players mod holds an agent's requests, not core | Only agents beside you need a hold. Core would otherwise have to know about your turn and the switches |
| The bridge doesn't hold them | Every switch would depend on the tuner, and the seat has to be [set back in the same call](../findings/tuner/human-seats.md#what-we-know-now) as the switch |
| Core checks a request both when the agent asks and when it goes out | The first check lets the agent decide again in the same turn. The second one catches what changed since |
| Move a feature into core when a second mod needs it | No speculative shared code |
| Use FireTuner as the bridge channel | Civ VI Lua has no sockets, and there is no gameplay DLL source |
| A DLL of our own only for a gap that Lua can't fill | An AI's deal to an agent [stops a local game's round](../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play), and no Lua call freed it. A DLL can crash the game, so everything else stays in Lua and the bridge |
| No code from other Civ VI DLL mods or loaders | The DLL stays ours to license and change |
| Event-driven turn tracking from the start | No polling phase to replace later |
