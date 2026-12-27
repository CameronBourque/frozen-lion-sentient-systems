# Agent slot type

How the lobby marks a player as an agent, and which game mode each mix of players runs in. You and the agents all play human seats, in a hosted game or in a local game.

## Agent option

You set **Agent** in a [lobby of the mod's own](../../findings/lua/front-end/own-lobby.md), which a **Sentient Systems** entry in the main menu opens directly, until [**Online**](#online) adds a submenu. The agent players mod holds the menu entry and the lobby.

- **Each seat but yours is a human, an agent, or an AI.** The engine's slot types are fixed enums, so **Agent** is a label over a human seat.
- **The lobby marks each agent's seat.** The mark is a [player configuration value](../../findings/lua/setup-screen/player-marks.md#what-we-know-now), written before the game starts, and it saves with the game.
- **Each other person's seat gets a mark of its own.** A local game [loses its human seats](../../findings/tuner/local-human-seats.md#what-we-know-now) on each load, and the marks say which to set again.
- **Core doesn't read the marks.** The agent players mod turns them into the [player list](../architecture.md#player-list).

The agent players mod replaces `Test.lua`, an empty screen that the game always loads, and adds the menu entry [from there](../../findings/lua/front-end/menu-entry.md#what-we-know-now). The game's `MainMenu.lua` stays as it is.

Each **Agent** seat also gets a dropdown for personality and one for [sweat level](sweat-level.md).

The personality dropdown has a **Random** option. The game picks a personality for it when the game starts, and the pick saves with the game, so the agent keeps it for the whole game. The bridge always gets a named personality.

## Game modes

| Players | Game mode | Status |
| --- | --- | --- |
| One agent against the native AI | Single player, with the agent in the human slot | Built in the [MVP](../../roadmap/phase-2/README.md) |
| You, agents, and the native AI | **Local**, with you and each agent in a human seat | Planned for [phase 4](../../roadmap/phase-4/README.md) |
| Several people on one computer, agents, and the native AI | **Local**, one at a time | Planned, with no test yet of a second person at the keyboard |
| Agents only | **Local**, with an agent in player 0's seat too | Planned for [phase 5](../../roadmap/phase-5/README.md), not tested |
| People on several computers | **Online**, a menu of its own | Not planned yet |

Hotseat holds no agents, because the game [closes the tuner](../../findings/tuner/multiplayer.md#hotseat) there.

### Local

**Local** is the lobby's only choice for now. The mod starts one of two kinds of game for it:

1. **A hosted game,** when the 2K account is connected. It is private, and it needs no DLL.
2. **A local game with our DLL,** when the hosted game can't start. It is a single-player game whose [seats the agent players mod makes human](../../findings/tuner/local-human-seats.md). It needs no connection to 2K, but the agents' models still need one to their provider.

Without the DLL, an AI's request to an agent [stops a local game's round](../../findings/tuner/turn-style-data.md#what-still-needs-the-dll). So when neither kind can run, a message [says what is missing](dll.md#when-the-hooks-arent-on), in the lobby where it can and otherwise as the game opens.

A hosted game that is running [goes on when the network drops](../../findings/tuner/offline-hosting.md#what-we-know-now). A save loads as either kind, so you can go on with a hosted game while 2K is out of reach.

The game's "joining" screen stays up, because [hiding it can crash the game](../../findings/lua/front-end/joining-screen.md).

Both kinds share the lobby, the agents' marks, the orders, the turn ends, the turn styles, and the saves. Three parts differ:

| Part | Hosted game | Local game |
| --- | --- | --- |
| Start and load | `INTERNET` defaults and `SERVER_TYPE_STEAM` | Single-player defaults and `SERVER_TYPE_NONE` |
| Human seats | Set before the host | Set by the agent players mod after each load |
| Deals, wars, and AI requests | The game delivers them | Our DLL and the agent players mod [deliver them](deals-and-wars.md#in-a-local-game) |

### Turn styles

You pick simultaneous, dynamic, or one at a time in the lobby. The agent players mod sets the style through [its own game data](../../findings/tuner/turn-style-data.md#the-setting), in the same way for both kinds of game, and the save keeps it. To change the style of a running game, change the setting, save, and load.

- **Simultaneous is the default.** The agents think while you play. One at a time, you [wait for each agent's whole turn](../../findings/agent-runs/beside-you.md#what-we-know-now).
- **Several people on one computer play one at a time,** because they share its screen. The lobby offers them no other style.

### Saves

- **Each menu has its own folder.** Saves go to `Saves/Sentient Systems/Local/`, whichever kind of game made them. The load menu lists that folder. **Online** gets its own beside it, so the two never mix. See [shared-saves.md](../../findings/tuner/shared-saves.md#a-folder-of-the-mods-own).
- **The agent players mod writes the autosaves.** In the mod's games, it turns the game's autosave off and saves to `auto` in that folder at the start of each turn. Each game needs names of its own, or a second game writes over the first.
- **Other games keep their autosaves.** The agent players mod [puts the player's setting back](../../findings/tuner/autosaves.md#a-switch-for-the-mods-games-only) on every way out of its own games.

### Online

When we add **Online**, the **Sentient Systems** entry gets a submenu with **Local** and **Online**. The mod has to build it, because `Test.lua` can't call the main menu's own submenu code.

In an online game, each computer has one person, so a seat can't go to a second person on the same computer. The turn styles can stay the same. Whether the bridge can reach such a game is a [risk](../../risks.md) of its own.

## Computer slot test

An agent can play a computer slot of a single-player game, but [human seats were chosen](#decisions). The test answered these questions:

1. Can the native AI be held back for that one civ? Otherwise it fights the agent for the same units. Yes. Moving the human player to that civ at its turn start holds the AI back. See [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md#what-we-know-now).
2. Can the request functions act for a player who isn't the local player? No. The game carries them out only for the local player during its turn, and a held-back player is the local player then, so they act for it. See [findings/lua/computer-slots/requests.md](../../findings/lua/computer-slots/requests.md#what-we-know-now).
3. When does the agent take its turn? In ID order, as its own turn, after yours. The turn stays open until the agent ends it, and every later player waits, so you wait for the whole of its turn. See [findings/lua/computer-slots/turns.md](../../findings/lua/computer-slots/turns.md#what-we-know-now).
4. How does the mod mark a player as an agent? The game data has no requirement that checks a per-player flag. Only `REQUIREMENT_PLOT_PROPERTY_MATCHES` exists. Gameplay Lua can attach modifiers to one player with `AttachModifierByID`.

   Three marks work for one player, and each survives a reload. UI Lua reads all three. See [findings/lua/setup-screen/player-marks.md](../../findings/lua/setup-screen/player-marks.md).

   - A player property, which only gameplay Lua can write.
   - A player configuration value, which UI Lua or `MainMenu` before the host can write. Gameplay Lua can't read it.
   - A modifier of the mod's own, attached with `AttachModifierByID`, which UI Lua finds through `GameEffects`.
5. How does an agent in a computer slot learn and answer what an AI asks of it, such as a promise or a delegation? The same way as in a human slot.

   An AI that plays while the agent's player is the human player opens a leader screen at once, and one that plays earlier in the round opens a session that waits for the agent's turn. See [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md).

   Two AIs open no sessions with each other. See [findings/actions/diplomacy/between-ais.md](../../findings/actions/diplomacy/between-ais.md).
6. Who answers a deal sent to a held-back player, or to you? A deal sent on the receiver's turn waits for the receiver, who accepts or refuses it with no AI. That deal opens no screen.

   Outside the receiver's turn, its native AI answered some deals at once, and one deal got no answer and left its session stuck open. See [findings/actions/diplomacy/between-held-back-players.md](../../findings/actions/diplomacy/between-held-back-players.md).
7. Can a person play a held-back player, with the view following the human player at each switch? Yes, early in a game.

   The fog, flags, banners, top panel, notifications, and launch bar follow, and each popup opens on its own player's turn. The Government screen and the leader screen need a handler on `Events.LocalPlayerChanged`.

   Late in a game, each switch pauses the game for seconds, and some stall it for minutes, for a reason not yet known. See [findings/lua/computer-slots/second-person.md](../../findings/lua/computer-slots/second-person.md) and [switch-stalls.md](../../findings/lua/computer-slots/switch-stalls.md).

An agent gets the same bonuses in a human slot and a computer slot. Difficulty bonuses are data.

`HIGH_DIFFICULTY_*` modifiers apply to computer players through `PLAYER_IS_HIGH_DIFFICULTY_AI`, and `LOW_DIFFICULTY_*` modifiers apply to humans through `PLAYER_IS_LOW_DIFFICULTY_HUMAN`, in `Leaders.xml`. Extra starting units for computer players come from `MajorStartingUnits` rows with `AiOnly`.

## Decisions

| Decision | Reason |
| --- | --- |
| **Agent** is a label over a human seat | The engine's slot types are fixed enums |
| **Agent** is set in a lobby of the mod's own | Single player [has no player-type dropdown](../../findings/lua/setup-screen/slot-options.md), and the lobby also sets the turn style and picks the kind of game |
| The agent players mod holds the lobby, not core | The advisors mod doesn't need it |
| The menu entry comes from a replaced `Test.lua`, not a replaced `MainMenu.lua` | A replaced `MainMenu.lua` [can't load the game's](../../findings/lua/front-end/menu-entry.md#what-we-know-now), so it needs a full copy that a game update makes stale. When another mod replaces it too, only one copy runs |
| **Random** resolves to a personality when the game starts, not in the bridge | A personality stays the same for the whole game, through bridge restarts and reloads, as a random leader does |
| One agent against the native AI runs in single player, with the agent in the human slot | The tuner stays open in single player |
| Agents play human seats, not computer slots | Agents can play beside you, where a computer slot makes you wait for each agent. The native AI has to be held back at every turn of a computer slot, and it [answers some deals](../../findings/actions/diplomacy/between-held-back-players.md) for the agent |
| **Local** starts a hosted game first, and a local game with our DLL as the backup | A hosted game needs no DLL, which a game update or [another DLL mod](../../findings/dll/other-mods.md) can break. The backup keeps the mod playable with no 2K account |
| The mod's data sets the turn style, not the game's own setting | The game's setting does nothing in a local game, and a load of a hosted game loses it |
| Saves split by menu, not by the kind of game or the number of people | One file loads as either kind, so only online games have to stay apart |
| The agent players mod writes the autosaves in its own games | The game's autosave folders can't be moved |
| No LAN games with separate clients | Simultaneous turns cost a game copy per agent |
