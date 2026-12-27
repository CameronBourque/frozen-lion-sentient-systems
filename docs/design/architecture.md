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
- **With no list, the human players are the agent players.** One agent in single player then needs only core. The agent players mod clears the list when no seat has a mark.

The two mods share the list through `ExposedMembers`. No test has shared a value between two mods' UI states yet. See question 2 in [lua/contexts.md](../findings/lua/contexts.md#questions).

## Decisions

| Decision | Reason |
| --- | --- |
| A model's reads and actions go through core only | Both feature mods need them, and the visibility checks and failure reasons stay in one place |
| A feature mod calls game Lua for its own screens, game setup, and turn handling | No other mod needs them. A rule that kept all game Lua in core would put every feature there |
| The agent players mod tells core which players the bridge plays | Core runs without the feature mods, and a change to the lobby or the marks leaves core alone |
| Move a feature into core when a second mod needs it | No speculative shared code |
| Use FireTuner as the bridge channel | Civ VI Lua has no sockets, and there is no gameplay DLL source |
| A DLL of our own only for a gap that Lua can't fill | An AI's deal to an agent [stops a local game's round](../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play), and no Lua call freed it. A DLL can crash the game, so everything else stays in Lua and the bridge |
| No code from other Civ VI DLL mods or loaders | The DLL stays ours to license and change |
| Event-driven turn tracking from the start | No polling phase to replace later |
