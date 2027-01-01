# A hosted game's mode in a local game

Status: confirmed. In a running local game, a UI script set the `INTERNET` game mode and broadcast it. An AI's deal or request to an agent then became a notification, and the round went on, with no DLL of ours and the tuner open.

How a local game can deliver deals and requests to agents as a hosted game does. Why it otherwise stops is in [local-game-wars.md](../actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play).

## Questions

1. Does **Load Game** in the pause menu start a local game when a hosted game's connection has dropped? Steam did nothing when asked to go offline while a game ran.
2. Can the same broadcast, the other way, let [Lua denounce for an agent](../actions/diplomacy/denouncements.md#why-the-game-drops-it) with no DLL?

## What we know now

Confirmed on Windows with Civ VI 1.0.12.74, 2027-01-01, in games started or loaded with `SERVER_TYPE_NONE`. You were player 0, and players 1 and 2 were agents in human seats.

- **Two calls change the mode for both sides.** After `GameConfiguration.SetGameMode(GameModeTypes.INTERNET)` and `Network.BroadcastGameConfig()` in a UI state, `GameConfiguration.IsAnyMultiplayer()` was true in `GameCore_Tuner` too. Without the broadcast, only the UI side changed.
- **The server stays local.** The game still has no connection, and only its mode says otherwise.
- **The tuner stays open after the loading screen.** The calls on `Events.LoadScreenClose` left port 4318 listening. As the UI script loaded, the same calls closed it.
- **A late round no longer stops.** In a save on turn 96, AIs sent deals, warnings, and embassy requests to both agents. Without the calls, the round stopped at the first open deal. With them, each became a `NOTIFICATION_DIPLOMACY_SESSION`, and turn 97 began.
- **It works with every set of rules.** Three rounds ended with the standard rules, Rise and Fall, and Gathering Storm, each with another turn style. The first two don't load our DLL at all.
- **A deal to an agent arrives.** With the standard rules, your gift of 7 gold waited for agent 1 over two rounds, and after a save and a load. The agent accepted it at its switch, and the gold moved.
- **The game tells you of an agent's war.** You got one `NOTIFICATION_DECLARE_WAR`, with the agent's name in it.
- **The game's own screens take an agent for a person.** You clicked each notification with the mouse. The leader screen had **Accept Gift** and **Refuse Gift** for a gift, and **Accept Deal** and **Refuse Deal** for a deal and a peace offer.

  Each answer closed the screen. The gift's gold moved, the refused deal moved none, and the peace ended the war. In the single-player mode, these screens [need three patches](../actions/diplomacy/local-game-notices.md#the-leader-screen).
- **An AI's message to you waits too.** One came as a notification over 11 rounds, and the rounds went on.
- **It works beside DeDesync and Civ6 Performance (Full).** DeDesync's DLL loaded through ours. Civ6 Performance (Full) [kept ours out](../dll/loader-plugin.md#beside-civ6-performance-full), and only an agent's denouncement changed: it waited for the agent's switch.

  With each mod on, your gift reached agent 1, which accepted it, and you got one notice of agent 2's war.
- **Saves go both ways.** With Steam offline, a hosted game's save loaded from the pause menu and played on as a local game. With Steam online again, a local game's save loaded as a hosted game.
- **The game's notifications use the seat's name.** Your seat [has none](player-names.md#in-a-single-player-game) in a local game, so your deal read " has proposed a deal." until the mod named your seat.
- **The pause menu hides its own Load Game,** as in a hosted game.
- **It works with Steam in offline mode.** `Network.IsInternetLobbyServiceAvailable()` was false, and the game refused the hosted game by itself. The local game then started from the lobby and loaded a save.

  The gift, the war notice, and the late round went as they did online. In the other runs, Steam was online and a script stood in for the refused host.
- **A load starts in the single-player mode again,** so the calls have to run after each one.

## Method

1. Start or load a local game with two agents in human seats, as [local-human-seats.md](local-human-seats.md#method) says.
2. On `Events.LoadScreenClose`, run the two calls above in a UI script. Check `GameConfiguration.IsAnyMultiplayer()` in `GameCore_Tuner`.
3. For an AI's deals, load a save from late in a game and end the round. For a deal of your own, follow [dll/human-deals.md](../dll/human-deals.md#method), and close the session 2 s after you send it.
4. For an agent's deal to you, call `SentientSystems_SwitchSeat(agent, 0)` in the agent players mod's UI state. Send the deal, close the session after 2 s, and switch back with `SentientSystems_SwitchSeat(0, 0)`. Then click its notification.

   Don't call `moveSeat` by itself. It leaves your seat to the native AI, which accepted the gift and ended your turn.
5. For the other mods, turn each one on in the main menu, and read which DLLs the process holds.
6. For the rules, set `RULESET` in the setup before the host. `SELECT GameCore FROM Rulesets` in the configuration database names the DLL that the game loads.

## Results

| Rules | Turn style | DLL that the game loaded | Rounds |
| --- | --- | --- | --- |
| Standard | Simultaneous | The game's own | Turns 1 to 8, with a save and a load |
| Standard | Dynamic | The game's own | Turns 1 to 6 |
| Rise and Fall | Dynamic, then simultaneous | The game's own | Turns 1 to 4, and 1 to 6 |
| Gathering Storm | One at a time | Ours, which has no hook for local games | Turns 1 to 4 |
| Gathering Storm, Steam offline | Simultaneous | Ours, which has no hook for local games | Turns 1 to 8, with a save and a load |
| Gathering Storm, Steam offline | One at a time | Ours | Turns 1 to 4 |
| Gathering Storm, Steam offline | Dynamic | Ours | Turns 1 to 4 |
| Gathering Storm, a hosted game's save, Steam offline | Simultaneous | Ours | Turns 4 to 8 |
| Gathering Storm, with an agent's deals and war | Simultaneous | Ours | Turns 1 to 16 |
| Gathering Storm, beside DeDesync | Simultaneous | Ours, which loaded DeDesync's | Turns 1 to 9 |
| Gathering Storm, beside Civ6 Performance (Full) | Simultaneous | The game's own, with that mod's plugins | Turns 1 to 7 |
| Gathering Storm, a late save | One at a time | The game's own, because the agent players mod was off and the tuner made the calls | Turn 96 to 97, with Steam online and offline |

Date checked: running game on Windows on 2027-01-01.
