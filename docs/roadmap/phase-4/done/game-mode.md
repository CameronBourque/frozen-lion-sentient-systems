# Phase 4: game mode step

The done step of [phase 4](../README.md) that chose the game mode for you and several agents.

## Choose the game mode

Pull request: docs: choose the game mode for you and several agents.

It chose human seats for the agents, in a hosted game when the 2K account is connected, and in a local game with our DLL when it isn't.

- **Turn styles.** Simultaneous, dynamic, and one at a time work in both kinds of game. A row of the mod's game data sets the style, with no DLL, and a save keeps it.
- **Real agents.** In 10 turns beside two agents that a model played, your next turn began 1.1 to 2.2 s after you ended yours. No order failed because something moved.
- **AI requests.** A local game still needs the DLL, or an AI's request to an agent stops the round.
- **Saves.** One save loads as either kind of game, and the mod can keep its saves in a folder of its own.
- **Autosaves.** The mod can write its own, and turn the game's off in its own games only.
- **Not tested.** A second person at the keyboard, a late game with real agents, real agents in a local game with simultaneous turns, and a game with agents only.

Where the results live:

- The game modes, turn styles, and saves are in [design/agents/slot-type.md](../../../design/agents/slot-type.md#game-modes).
- The turn styles are in [findings/tuner/turn-styles.md](../../../findings/tuner/turn-styles.md) and [findings/tuner/turn-style-data.md](../../../findings/tuner/turn-style-data.md).
- The turns beside two agents are in [findings/agent-runs/beside-you.md](../../../findings/agent-runs/beside-you.md).
- The saves are in [findings/tuner/shared-saves.md](../../../findings/tuner/shared-saves.md) and [findings/tuner/autosaves.md](../../../findings/tuner/autosaves.md).
- The risks are in [risks.md](../../../risks.md).
