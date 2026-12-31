# Load and end lines

The lines that say a game has loaded, that the player left it, and that it is over. Part of the [core mod lines](README.md).

## Load line

Each time the UI script loads, including after a live reload, it prints `CORE_LOADED <state>`, with the state name from `ContextPtr:GetID()`. The bridge logs it, which marks where the core mod started.

## Load signal

The UI script prints these lines during a load:

- **`LOAD_READY <start>`.** `Events.LoadGameViewStateDone` prints it when the loading screen shows its button. The tuner carries the line, but runs no commands until the click.

  `<start>` is `new` for a new game and `saved` for a loaded save, from `GameConfiguration.IsSavedGame()`. A [restart](../../../../findings/lua/new-or-loaded.md#what-we-know-now) is a new game. An older core mod leaves it out, and the bridge then doesn't know which one it is.
- **`GAME_READY <turn>`.** `Events.LoadScreenClose` prints it, with the turn from `Game.GetCurrentGameTurn()`, when the button is clicked, by the player or by the game. Commands work from then on.

  In two loads the turn was one less than the state's, as [agent-loop.md](../../../../findings/agent-runs/agent-loop.md#end-turn-run) says, so the bridge reads the turn from the state.

The socket resets right after the click, and the `GAME_READY` line reaches the bridge first. In hotseat and other games where the game clicks the button, the two lines come one right after the other. See [findings/lua/state-list.md](../../../../findings/lua/state-list.md#state-list-over-a-session).

`Events.LoadScreenClose` also calls `Automation.SetAutoStartEnabled(false)`. A test preset turns on [auto-start](../../../../findings/lua/front-end/auto-start.md) so the loading screen clicks its own button, and the flag stays on through the load. With it off, the player's next load waits for their click.

## Exit line

`Events.ExitToMainMenu` prints `GAME_EXIT <turn>`, with the turn from `Game.GetCurrentGameTurn()`, when the player exits to the main menu from the pause menu or the end-of-game screen. The socket stays open through the exit, and the line reaches the bridge before the in-game states close.

No mod Lua runs in the front end, so this line is the bridge's only sign of the exit. See [findings/lua/front-end/mod-lua.md](../../../../findings/lua/front-end/mod-lua.md). An exit to the desktop closes the socket, and the bridge logs `disconnected`.

## Game over lines

`Events.TeamVictory` prints `GAME_OVER <turn> <victory> <playerID>...` when a team wins, such as `GAME_OVER 91 VICTORY_CULTURE 0`. It names the victory's type and each living player on the winning team.

After the players, it has `checkpoint <ID> <next ID>`, with the [checkpoint ID](../game.md#checkpoint-id) that the win used and the one that the next save takes. It leaves them out when the game has no ID, or when the core mod can't write the next one, so the run still stops.

`Events.PlayerDefeat` prints `AGENT_DEFEATED <playerID> <turn> <defeat>` when an agent player is out of the game, such as `AGENT_DEFEATED 0 40 DEFEAT_DEFAULT`. It prints nothing for an AI player.

`NO_AGENTS_LEFT <turn>` follows it when no other agent player is alive. The [resync](turns.md#resync) prints it too, because a run that starts after the last defeat gets no turn line. A game with no agent player prints none.

The first two read the type as the end-of-game screen does, as [game-end.md](../../../../findings/state/victories/game-end.md) says. What the bridge does with the lines is in [stopping.md](../../../agents/turn-loop/stopping.md).

## Decisions

| Decision | Reason |
| --- | --- |
| The load signal is tagged lines from the loading screen's events | The bridge reads only tagged lines. `LOAD_READY` comes before the click, so the new log file starts there. `GAME_READY` arrives before the socket resets, so it needs no resync |
| `LOAD_READY` says whether the game is new, and the bridge doesn't work it out from the checkpoint IDs | A save from before the IDs has none, so it would look like a new game. The line also comes before the click, when the bridge can't ask the game |
| The core mod turns off auto-start on every `LoadScreenClose`, not only after a test preset | The flag stays on through a load, and the mod can't tell a preset's load from the player's. Turning it off after each load costs one call, and the player never has a load skip its button |
| The game over line names the winning team's players, not the team | The bridge knows players, not teams, and a final metrics line says whether its player won |
| The checkpoint IDs of a win are in the game over line, not in a line of their own | The bridge needs the win's ID for the `final` metrics lines, which it writes on this line |
| The core mod says when no agent player is left, not the bridge | The core mod can ask the game who is alive at any time. The bridge would have to count defeats, and it misses the ones from before it connected |
| The exit line comes from `Events.ExitToMainMenu` in game, not from the front end or a poll of the state list | A mod's front-end UI context doesn't load. A poll would send a tuner request every few seconds and can't run during a load, and the in-game event fires on each exit button |
