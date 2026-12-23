# Who can find a hosted game

Status: open. Steam's server browser lists a game hosted with `SERVER_TYPE_STEAM` on its LAN tab, with `PRIVATE_GAME` on or off. A Steam friend who doesn't own Civ VI couldn't see the game with the setting off. No one who owns Civ VI has looked for the game or tried to join it.

Whether someone else can find or join the game that you host, and what its server tells them. How to host it is in [multiplayer.md](multiplayer.md#method).

## Questions

1. Can someone on another network who owns Civ VI find the game, with `PRIVATE_GAME` on or off?
2. Can someone join the game when `PRIVATE_GAME` is true, and does joining take an agent's seat or an AI's?
3. Does the game's hidden Pitboss lobby list the game, and can it filter by mod?

## What we know now

Confirmed on Windows, on 2026-12-22 and 2026-12-23. The checks ran on the computer that hosted the game, unless a line says otherwise.

- **`PRIVATE_GAME` doesn't hide the game on your network.** The **LAN** tab of Steam's **Game Servers** window listed the game with the setting on and with it off. Neither row had the lock icon that marks a password.
- **Steam's Internet tab can't search for Civ VI.** The tab needs a game picked from its list, and Civ VI isn't in the list. It was missing for the host, who owns the game, and for the friend.
- **Steam showed a friend no way to the game.** The friend doesn't own Civ VI, and looked with `PRIVATE_GAME` off, before the launch and on turn 1.

  Their friends list showed the host in Civ VI, with no **Join Game** or **View game info** in the menu. The **Friends** tab of **Game Servers** was empty.
- **The server answers anyone who can reach its port.** It replied to Steam server queries on UDP port 27016, at `127.0.0.1` and at the computer's LAN address, with `PRIVATE_GAME` on and off.
- **The reply names the game, not the players.** It holds the game name, the map, the map size, and the player count of 0 out of 4. After the launch, it also holds the game version, the speed, and whether the game has started.

  The player list was empty with two human seats, before and after the launch. No field names the mods.
- **Only the public games were VAC secure.** Steam's log line `Server is VAC secure` appeared for each of three games with `PRIVATE_GAME` off, and for none of three with it on. The VAC field in the replies that were read matched.
- **The hidden Pitboss lobby didn't search when called from the tuner.** `Matchmaking.RefreshGameList()` left `Matchmaking.IsRefreshingGameList()` false and the list empty, with a game hosted and with none. An empty list there says nothing about the game.
- **Opening the Internet lobby while hosting stops the server.** `Matchmaking.InitLobby(LobbyTypes.LOBBY_INTERNET)` and a refresh ran in a hosted session. The log shows the game server shut down in the same second, and Civ VI crashed with an access violation.

## Method

1. Host a game as [multiplayer.md](multiplayer.md#method) says, with `PRIVATE_GAME` set to false and `GAME_NAME` set to a name of your own after the refresh. Don't launch it.
2. Send the Steam server queries `A2S_INFO`, `A2S_PLAYER`, and `A2S_RULES` to UDP port 27016, at `127.0.0.1` and at the LAN address.
3. In Steam, open **View**, then **Game Servers**. Look for the game on the **LAN** tab, and for Civ VI in the game list of the **Internet** tab.
4. Leave the session with `HandleExitRequest()` in `JoiningRoom`. Repeat steps 1 to 3 with `PRIVATE_GAME` set to true. Refresh the **LAN** tab first, because it keeps old rows.
5. Host with `PRIVATE_GAME` set to false. Ask a Steam friend to open the menu on your name in their friends list, and the **Friends** and **Internet** tabs of **Game Servers**. Call `Network.LaunchGame()` in `MainMenu`, and ask them to look again on turn 1.
6. To answer the open questions, ask someone on another network with Civ VI on Steam to look for the game, and then to join it, first with no invite and then from the Steam friends list.

Don't call `Matchmaking.InitLobby` while a game is hosted.

## Results

| `PRIVATE_GAME` | Server replies | LAN tab | Internet tab | VAC secure |
| --- | --- | --- | --- | --- |
| `false` | Yes | Listed, 0/4 players | Civ VI not offered | Yes |
| `true` | Yes | Listed, 0/4 players | Civ VI not offered | No |

A Steam friend without Civ VI, with `PRIVATE_GAME` off:

| Game | Friends list menu | Friends tab | Internet tab |
| --- | --- | --- | --- |
| Before the launch | No **Join Game** | Empty | Not checked |
| Turn 1 | No **Join Game** | Empty | Civ VI not offered |

Date checked: running game and Steam on Windows on 2026-12-22 and 2026-12-23.
