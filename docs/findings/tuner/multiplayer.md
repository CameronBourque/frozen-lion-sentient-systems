# Multiplayer

Status: open. Hotseat, LAN, and an Internet game close the tuner on Windows. A game hosted with `SERVER_TYPE_STEAM` from the tuner keeps it open, with two human players. How an agent plays the second one is in [human-seats.md](human-seats.md), and who can find the game is in [hosted-game-search.md](hosted-game-search.md).

What the tuner and the core mod can do in hotseat and online games. The advisors mod needs the tuner in online games. See [design/advisors.md](../../design/advisors.md). Agent players need a way to act in any game that has you and an agent in it. See [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md).

## Questions

1. Does a game hosted with `SERVER_TYPE_STEAM` run for many turns with the tuner open?
2. Do `SERVER_TYPE_CROSSPLAY`, `SERVER_TYPE_FIRAXIS_CLOUD`, and `SERVER_TYPE_STEAM_DEDICATED` keep the tuner open? Crossplay needs an Epic sign-in, and failed with `EOS_InvalidUser` without one.

## What we know now

### Hotseat

| Item | Value | Status |
| --- | --- | --- |
| Tuner | The game closes 4318 in hotseat, so no client can connect. Port 4319 is no substitute. See [tuner/protocol.md](protocol.md#what-we-know-now) | Confirmed, 2026-10-22 |
| Core mod | The mod runs, and `[SENTIENTSYSTEMS] AGENT_TURN` reaches `Lua.log`. A program can read the log, but it can't send anything into the game | Confirmed, 2026-10-22 |
| Turn order | The humans take their turns one at a time in slot order, each behind the pass screen, and then the AI players go. `AGENT_TURN` printed once for each human each round. See [lua/contexts.md](../lua/contexts.md#turn-events-differ-by-script-type) | Confirmed, 2026-10-22 |
| Local player | `Game.GetLocalPlayer()` follows the human whose turn it is. See [game-api.md](../game-api.md#active-player) | Confirmed, 2026-10-22 |
| Live reload | Editing the mod's UI Lua file reloads it in a running hotseat game. See [lua/state-list.md](../lua/state-list.md#state-list-over-a-session) | Confirmed, 2026-10-22 |

### Hosted from the tuner with two humans

Two slots were set to `SS_TAKEN` in `MainMenu`, and the game was hosted with `Network.HostGame`. Confirmed on Windows, 2026-12-22:

- **`SERVER_TYPE_STEAM` keeps the tuner open.** The tuner answered in the session, through the load, and in game on turn 1. `Players[0]:IsHuman()` and `Players[1]:IsHuman()` were both true, and `Game.GetLocalPlayer()` was 0.
- **Both turns were active at once.** `IsTurnActive()` was true for players 0 and 1 on turn 1, and false for the two AI players. In hotseat, the humans play one at a time.
- **A move acts for the second human player with no switch.** While `Game.GetLocalPlayer()` was 0, `UnitManager.RequestOperation` with `MOVE_TO` in `InGame` moved player 1's unit from (32,26) to (32,27).

  In single player, the game refuses that move for a held-back player, as [requests.md](../lua/computer-slots/requests.md#what-we-know-now) shows.
- **A switch gives the other player to the native AI.** After `SetLocalPlayerAndObserver(1)`, player 0's slot was `SS_COMPUTER`, and its settler and warrior had been used. After the switch back, the same happened to player 1.

- **More requests act for the second human player with no switch.** Confirmed, 2026-12-22:
  - `UnitManager.RequestOperation` with `FOUND_CITY` founded player 1's city.
  - `SentientSystems_SetResearch(1, "TECH_MINING")` returned `ok`, and the research was set.
  - `SentientSystems_SetProduction` returned `ok` for a slinger and a monument. The city's queue wasn't read after it.
- **The round waits for the second human player.** After player 0 ended its turn, player 1's stayed active for 100 s, until the test ended it.
- **A turn timer didn't end its turn.** `TURN_TIMER_TYPE` was `TURNTIMER_STANDARD` and `TURN_TIMER_TIME` was 60, both set before the host. Player 1's turn was still active 111 s after it began.
- **No function ends a named player's turn.** `PlayerManager`, the player objects, and `PlayerOperations` have none in `InGame` or `GameCore_Tuner`. `PlayerConfigurations[1]:SetReady(true)` changed nothing.
- **A switch after player 0's turn ends it.** With player 0's turn over, `SetLocalPlayerAndObserver(1)` left player 0's units alone, and `ACTION_ENDTURN` then ended player 1's turn.

  The switch back came 1 s later, after turn 2 had started. The native AI played player 0's turn 2 and founded its city, and then played player 1's turn 3. A faster switch back avoids that, as [human-seats.md](human-seats.md#what-we-know-now) shows.
- **It saves.** `Network.SaveGame` with `SaveTypes.NETWORK_MULTIPLAYER` wrote the file to `Saves\Multi\`. How it loads is in [human-seat-saves.md](human-seat-saves.md).
- **It is the server type of the hidden Pitboss lobby.** `LobbyTypes.lua` in `<game>\Base\Assets\UI\FrontEnd\Multiplayer\` maps the `PITBOSS_INTERNET` and `PITBOSS_LAN` lobbies to it. No menu button opens either one. Confirmed in files.
- **Its screen stays at "joining".** The game never showed its lobby. `Network.LaunchGame()` in `MainMenu` started the map anyway.
- **It needs the 2K account to have connected since Civ VI started.** With Civ VI started offline, the game refused to host, with Steam running and signed in. It still refused after the network came back, while the account was signed out.

  An earlier load with the account offline failed with "Failed to host game" in `net_connection_debug.log`. It worked after a restart with the account connected.
- **It hosts after the network drops.** With the network disconnected at the main menu, `Network.IsInternetLobbyServiceAvailable()` was false, and the game still hosted and reached turn 1. Its Steam server failed to connect until the network came back. For a drop in game, see [offline-hosting.md](offline-hosting.md).
- **It is an online game.** The game started a game server and connected it to Steam. `GameConfiguration.IsAnyMultiplayer()` was true, so the code that skips a popup or a movie in multiplayer skips it here.
- **`SERVER_TYPE_HOTSEAT`, `SERVER_TYPE_LAN`, and `SERVER_TYPE_INTERNET` close the tuner.** It closed when the game was hosted, before a map loaded. It came back after the lobby was left, with no restart of the game.
- **`SERVER_TYPE_NONE` starts with one human.** With `GameConfiguration.SetGameMode(GameModeTypes.HOTSEAT)` before the host, `IsHotseat()` was true in the menu. In game it was false, and only player 0 was human. The mod can make more seats human after the load, as [local-human-seats.md](local-human-seats.md#what-we-know-now) shows.

### Several humans in single player

A single-player game starts with one human, whatever the setup says. [local-human-seats.md](local-human-seats.md) adds more in game. Each of these tries ended with one human, checked with `Players[id]:IsHuman()` in game:

- Setting a second slot to `SlotStatus.SS_TAKEN` on the single-player setup screen and clicking Start. The one human moved to the changed slot.
- Setting two slots to `SS_TAKEN`, reading both back as taken, and launching with `Network.HostGame(ServerType.SERVER_TYPE_NONE)` from the tuner. Firaxis's test code launches the same way, in `Base/Assets/UI/Automation/Automation_StandardTests.lua`, lines 121 to 157 and 309.
- Loading a hotseat save from the single-player load menu. `GameConfiguration.IsHotseat()` was `false`, and only slot 0 was human.

`GameConfiguration.GetHumanPlayerCount()` returned 1 in each try, even when `IsHuman()` was true for a different slot, so don't use it to count humans. Confirmed on Windows, 2026-10-22.

### Online

This game was hosted from the game's own Internet screen.

- **Tuner.** The game closes 4318, as in hotseat. With the host loaded into the map, `netstat` showed nothing on 4318, and the game listened on `127.0.0.1:4319` only.

  The bridge and `npm run gate -- --read-only` waited for the tuner and never connected. Port 4319 is no substitute. See [tuner/protocol.md](protocol.md#what-we-know-now). Confirmed, 2026-10-23.
- **Core mod.** The mod runs, and `[SENTIENTSYSTEMS] AGENT_TURN 0` reached `Lua.log` once on each of turns 1 to 3. A program can read the log, but it can't send anything into the game. Confirmed, 2026-10-23.

## Rules for the test

- Run read-only Lua only. Do not request any action, because an action can cause a desync.
- Use a private lobby if the game lets you start one alone. Otherwise play with a friend who knows it's a test.

## Method

1. Set `EnableTuner 1` and host an online game.
2. Run `npm run state` at the repo root. It prints your state, choices, and trees, and sends no action. If it waits for the tuner and never connects, the socket is closed, and the other questions can't be answered.
3. Start the bridge with `npm run dev`. It logs the core version and the turn when it connects.
4. Play two or three turns. Watch the bridge for a `turn` line each turn, and the game for desync messages.

To host with two humans and the tuner open:

1. At the main menu, run the setup calls in [front-end/game-setup.md](../lua/front-end/game-setup.md#what-we-know-now) in `MainMenu`, with `GameConfiguration.SetToDefaults(GameModeTypes.INTERNET)` first. Leave out the host.
2. In `MainMenu`, set `PRIVATE_GAME` to true, set slots 0 and 1 to `SS_TAKEN`, and call `Network.HostGame(ServerType.SERVER_TYPE_STEAM)`.
3. When `Network.IsInSession()` is true, call `Network.LaunchGame()`.
4. In `InGame`, print each major player's `IsHuman()` and `IsTurnActive()`.
5. Leave with `Events.ExitToMainMenu()`. If the "joining" screen is still up in the menu, call `HandleExitRequest()` in `JoiningRoom`.

To test whether the tuner is open, run Lua through it. The game stops listening on 4318 while a client is connected, so `netstat` alone doesn't tell.

## Results

Hosted from the tuner on 2026-12-22, with slots 0 and 1 set to `SS_TAKEN`:

| Server type | Mode | Reached | Humans | Tuner |
| --- | --- | --- | --- | --- |
| `SERVER_TYPE_NONE` | `HOTSEAT` | Turn 1 | Player 0 | Open |
| `SERVER_TYPE_HOTSEAT` | `SINGLEPLAYER`, which the host changed to `HOTSEAT` | Lobby | Two slots taken | Closed |
| `SERVER_TYPE_LAN` | `LAN` | Lobby | Two slots taken | Closed |
| `SERVER_TYPE_INTERNET` | `INTERNET` | Lobby | Two slots taken | Closed |
| `SERVER_TYPE_STEAM` | `INTERNET` | Turn 1 | Players 0 and 1 | Open |
| `SERVER_TYPE_CROSSPLAY` | `CROSSPLAY` | Not hosted, `EOS_InvalidUser` | None | Open in the menu |

Three hosts with `SERVER_TYPE_STEAM` reached turn 1. The move and its switches ran in the second, and the other requests, the timer, and the save in the third.

The game hosted from the Internet screen:

| Question | Result | Date |
| --- | --- | --- |
| Socket opens | No. Nothing listened on 4318, and the bridge and the gate never connected | 2026-10-23 |
| Read-only Lua runs | Not reachable, because the socket is closed | 2026-10-23 |
| No desync | Not reachable, because no command could be sent. The game showed no desync message by turn 3 | 2026-10-23 |
| Event prints arrive | Not over the tuner. The turn signal reached `Lua.log` on each turn | 2026-10-23 |

Date checked: hotseat on Windows on 2026-10-22. An online game hosted from Windows on 2026-10-23. Games hosted from the tuner on Windows on 2026-12-22.
