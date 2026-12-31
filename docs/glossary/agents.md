# Agent terms

The names for the agents, the feature mods, and what the agents meet in the game. Part of the [glossary](README.md).

| Term | Meaning | Details |
| --- | --- | --- |
| Advisors mod | The feature mod that gives a human player read-only advisors, one per victory condition | [advisors.md](../design/advisors.md) |
| Agent | An LLM that plays Civ VI as a full player in an **Agent** slot. It is not the native AI | [knowledge-files.md](../design/knowledge-files.md#file-layout) |
| **Agent** slot | A player slot that an agent plays. The lobby shows it as **Agent**. In the game, it is a human seat | [agent-option.md](../design/agents/slot-type/agent-option.md) |
| Agent loop | The bridge code that runs an agent's turn. It sends the model a prompt and passes the model's tool calls to the MCP server | [turn-loop/](../design/agents/turn-loop/README.md) |
| Agent players mod | The feature mod that adds the lobby, agents, the turn loop, spectator mode, the narrator panel, and messaging | [agents/](../design/agents/README.md) |
| Checkpoint ID | A UUID that belongs to one save or one win. A save has its ID inside it, so the bridge can restore the memory of that moment | [memory.md](../design/memory.md#checkpoint-ids) |
| Cover card | The full-screen card that hides the map during agent turns when a human plays | [cover-and-spectator.md](../design/agents/cover-and-spectator.md#cover-card) |
| Deep strategic review | A mode of the agent loop that uses a stronger model and compacts the journal | [knowledge-files.md](../design/knowledge-files.md#file-layout) |
| Diplomacy DLL | The DLL of the agent players mod that the game loads in every game. It sends an agent's denouncements at once, and loads the local game DLL when Lua asks | [dll/hooks.md](../design/agents/dll/hooks.md#diplomacy-dll) |
| Diplomacy session | A conversation between two players on the leader screen, under one session ID. It holds one or more statements, and it stays open until a player closes it | [findings/actions/diplomacy/sessions.md](../findings/actions/diplomacy/sessions.md#what-a-session-holds) |
| Feature mod | The agent players mod or the advisors mod. Each has its own version and a required core range | [versioning.md](../design/versioning.md#packages) |
| First meeting | The diplomacy session an AI opens when it and the player meet. Its statements depend on who found whom and where | [findings/actions/diplomacy/first-meetings.md](../findings/actions/diplomacy/first-meetings.md) |
| Held request | A request of an agent that acts only while the agent is the local player. The agent players mod keeps it until the switch to that agent | [held-requests.md](../design/architecture/held-requests.md) |
| Knowledge files | The concept guides, civ notes, opening books, personalities, and sweat level files that teach agents the game | [knowledge-files.md](../design/knowledge-files.md) |
| Local game DLL | The DLL of the agent players mod that loads only in a local game with agents, which needs it. It turns an AI's request to an agent into a notification, and will deliver the deals that the game doesn't | [dll/hooks.md](../design/agents/dll/hooks.md#local-game-dll) |
| Native AI | The game's built-in computer players | [game-modes.md](../design/agents/slot-type/game-modes.md) |
| Opening book | A tree of plans for the first turns of a game. The agent picks an opening that fits its personality and start, and the opening branches as it learns more | [opening-books.md](../design/decision-support/opening-books.md) |
| Personality | A file that sets an agent's priorities, behavior rules, and narrator voice | [knowledge-files.md](../design/knowledge-files.md#layers) |
| Player list | The IDs of the players that the bridge plays. The agent players mod sets it, and core reads it | [agent-players.md](../design/architecture/agent-players.md#player-list) |
| Seat claim | What the bridge sets in core while a run or an MCP client plays your seat in single player | [agent-players.md](../design/architecture/agent-players.md#seat-claim) |
| Spectator mode | A game setup option for agent-only games that lets you watch agents play | [cover-and-spectator.md](../design/agents/cover-and-spectator.md#spectator-mode) |
| Spending limit | A cap in the config file on what model calls cost in one agent turn or one run of the bridge. A run is one start of the bridge | [turn-loop/stopping.md](../design/agents/turn-loop/stopping.md) |
| Sweat level | How hard an agent pushes toward victory: no sweat, balanced, or super sweat | [sweat-level.md](../design/agents/sweat-level.md) |
| Turn style | Whether the players of a game play at the same time or one at a time: simultaneous, dynamic, or one at a time. The game calls it the turn mode, and one at a time sequential turns | [game-modes.md](../design/agents/slot-type/game-modes.md#turn-styles) |
| Viewer | The person whose screen it is. It stays the same while an agent is the local player | [cover-and-spectator.md](../design/agents/cover-and-spectator.md#the-viewer) |
