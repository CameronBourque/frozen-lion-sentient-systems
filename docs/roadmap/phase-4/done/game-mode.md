# Phase 4: game mode steps

The done steps of [phase 4](../README.md) that chose the game mode for you and several agents, planned how to build it, and built the turn styles and the saves.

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

- The game modes, turn styles, and saves are in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md).
- The turn styles are in [findings/tuner/turns/turn-styles.md](../../../findings/tuner/turns/turn-styles.md) and [findings/tuner/turns/turn-style-data.md](../../../findings/tuner/turns/turn-style-data.md).
- The turns beside two agents are in [findings/agent-runs/beside-you.md](../../../findings/agent-runs/beside-you.md).
- The saves are in [findings/tuner/shared-saves.md](../../../findings/tuner/shared-saves.md) and [findings/tuner/autosaves.md](../../../findings/tuner/autosaves.md).
- The risks are in [risks/games.md](../../../risks/games.md).

## Plan the build steps

Pull request: docs: plan the build steps for the game mode.

It chose how the **Agent** option is built, and rewrote the build steps for agents in human seats.

- **The mods.** The lobby, the marks, the turn ends, and the DLL are in the agent players mod. Core is the interface that the feature mods use, and it learns who the agents are from a list that the agent players mod sets.
- **Held requests.** An agent's end turn, wars, and deals wait for the switch to it after your turn.
- **Checkpoints.** The bridge makes the checkpoint ID and copies the memory just before an end turn, so a save during your turn has the agents' latest finished memory.
- **The DLL.** Its hooks do nothing until the agent players mod turns them on in a local game with agents. No test has used that switch yet.
- **The gate.** It needs a hosted game and a local one.
- **Later phases.** The first public release, at `1.0.0`, comes in phase 6, before the work on personalities and play quality.

Where the results live:

- The boundary, the player list, and held requests are in [design/architecture/README.md](../../../design/architecture/README.md#core-boundary).
- The **Agent** option and the lobby are in [design/agents/slot-type/agent-option.md](../../../design/agents/slot-type/agent-option.md).
- The checkpoints are in [design/memory.md](../../../design/memory.md#checkpoint-ids), and the DLL is in [design/agents/dll/](../../../design/agents/dll/README.md).
- The steps are in the [step table](../README.md#steps), and the release is in [design/versioning.md](../../../design/versioning.md#bump-rules).

## Turn styles

Pull request: feat(agents): choose the turn style in the lobby.

You pick simultaneous, dynamic, or one at a time in the lobby, and the game keeps the style after a load.

- **Styles.** A hosted game started in each style, with the setting written from the tuner. Each kept its style after a save and a load.
- **Lobby.** With a second person in a seat, the lobby offered one at a time only. A game started from that setup played one at a time, also after a load.
- **Ordinary games.** The game's own setups got no turn style, and a hosted game with none kept its own turns.
- **Fixed on the way.** A smaller map left a person or an agent in the game with no row in the lobby.
- **Not tested.** The styles in a local game with the agent players mod, and a second person at the keyboard. The tuner changed the seats and the style in the lobby, not the mouse.

Where the results live:

- The setting and its rules are in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md#turn-styles).
- The data that sets a style is in [findings/tuner/turns/turn-style-data.md](../../../findings/tuner/turns/turn-style-data.md).
- How a setting shows in one screen only is in [findings/lua/front-end/game-setup.md](../../../findings/lua/front-end/game-setup.md#what-we-know-now).

## Saves in the lobby

Pull request: feat(agents): save and load games from the lobby.

The mod's games save to a folder of their own, and the lobby loads them from it.

- **Save.** **Save Game** in the pause menu opened on the folder, in the mod's games only. A press of the quicksave key wrote the game's file and the mod's.
- **Load.** A game started in the lobby was quicksaved, and loaded from the lobby after an exit to the main menu. It had the same seats, marks, and turn style.
- **Ordinary games.** They saved to the game's own folder. The main menu's **Load Game** listed and loaded an ordinary save.
- **Not tested.** **Load Game** in the lobby with no connection, in the game. The unit tests cover it.

Where the results live:

- The folder and the load are in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md#saves).
- How the mod changes the game's screens is in [findings/lua/save-screens.md](../../../findings/lua/save-screens.md).

## Autosaves

Pull request: feat(agents): autosave the mod's games.

The mod's games autosave to a folder of their own, the lobby loads them, and the game's own autosave is off in those games only.

- **Autosave.** Hosted games from the lobby wrote only the mod's autosaves, one for each turn. The last game's stayed until the next new game.
- **Load.** The **Autosaves** box listed the current game's files, and one of them loaded and played on.
- **Ordinary games.** The next one wrote the game's own autosaves, with the player's setting unchanged. The setting was also right after a quit and after a crash.
- **Not tested.** A late game, so how long an autosave holds one up is still a [question](../../../findings/tuner/autosaves.md#questions). Scripts changed the setting with the pause menu open, not the mouse in the options screen.

Where the results live:

- The folders, the settings, and the switch are in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md#autosaves).
- The calls and the checks are in [findings/tuner/autosaves.md](../../../findings/tuner/autosaves.md).

## Load in the pause menu

Pull request: feat(agents): load a game from the pause menu.

The pause menu of the mod's hosted games has a **Load Game** button, which loads a save with no trip through the lobby.

- **Load.** A quicksave and an autosave each loaded from the button, with the seats and marks as saved. The game exits to the main menu, which loads the save with no click.
- **Failed load.** A save that doesn't exist left the game at the main menu, and the next game from the lobby started as usual.
- **Several people.** A game with two people had no button, and its save loaded from the lobby.
- **Ordinary games.** In a single-player game, `Modding.log` showed none of the load's scripts, so the game keeps its own.
- **Fixed on the way.** After a load that failed, in the lobby too, the next hosted game stayed on the joining screen.
- **Not tested.** A load from the pause menu of an ordinary single-player game, online or with Steam in offline mode, and the pause menu of an ordinary hosted game. A real loss of the connection, because a script stood in for it. Scripts clicked the buttons, not the mouse.

Where the results live:

- The button and the way a load goes are in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md#starts-and-loads).
- What the game does with a load, and with one that fails, is in [findings/lua/in-game-load.md](../../../findings/lua/in-game-load.md).
- The load with no connection is part of the [local game](local-game.md#local-game) step.
