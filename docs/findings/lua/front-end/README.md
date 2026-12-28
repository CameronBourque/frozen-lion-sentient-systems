# Front-end calls

The calls that set up and start a game from the main menu, how a launch skips the loading screen's button, how the two terms screens are accepted, and what a mod can run in the front end. See the [Lua findings](../README.md).

The Lua states that the front end lists are in [state-list.md](../state-list.md).

| File | Topic |
| --- | --- |
| [game-setup.md](game-setup.md) | The calls that set up and host a game from the main menu with no setup screen, and the settings a preset writes |
| [setup-pickers.md](setup-pickers.md) | How a setup screen opens the game's windows for city-states, natural wonders, and leader pools |
| [setup-leaders.md](setup-leaders.md) | How a setup screen shows a leader dropdown for each player, and the rules that lock it before the host |
| [player-difficulty.md](player-difficulty.md) | How a setup screen gives each player a difficulty, and what it changes for an AI and a person |
| [auto-start.md](auto-start.md) | How a launch skips the loading screen's button, and how the flag is turned off again |
| [terms-screens.md](terms-screens.md) | How the copyright screen and the 2K legal screen are accepted before the main menu |
| [mod-lua.md](mod-lua.md) | Whether a mod can run Lua in the front end, and what the bridge sees when a game exits to the main menu |
| [menu-entry.md](menu-entry.md) | How a mod adds an entry to the main menu, and why it can't do so by replacing `MainMenu.lua` and loading the game's own copy |
| [joining-screen.md](joining-screen.md) | What happens when a script hides the "joining" screen while a hosted game launches |
| [own-lobby.md](own-lobby.md) | Whether a lobby screen in the mod can set human, agent, and AI seats, and start or load the game from its own buttons |
