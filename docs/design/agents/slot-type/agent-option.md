# Agent option

How you make a seat an agent in the lobby, and how the game remembers it. Part of the [agent slot type](README.md).

You set **Agent** in a [lobby of the mod's own](../../../findings/lua/front-end/own-lobby.md), which a **Sentient Systems** entry in the main menu opens directly, until [**Online**](game-modes.md#online) adds a submenu. The agent players mod holds the menu entry and the lobby.

- **Each seat but yours is a human, an agent, or an AI.** The engine's slot types are fixed enums, so **Agent** is a label over a human seat.
- **The lobby marks each agent's seat.** `SENTIENT_SYSTEMS_AGENT` is a [player configuration value](../../../findings/lua/setup-screen/player-marks.md#what-we-know-now), written before the game starts, and it saves with the game.
- **Each person's seat gets `SENTIENT_SYSTEMS_HUMAN`,** yours too. A local game [loses its human seats](../../../findings/tuner/local-human-seats.md#what-we-know-now) on each load, and the marks say which to set again.
- **Core doesn't read the marks.** The agent players mod turns them into the [player list](../../architecture/agent-players.md#player-list).

## Setup

The lobby works on the game's own setup, as the game's **Host Game** screen does. It keeps no copy of your choices.

- **It sets up the game when it opens.** The setup starts from the game's defaults for a hosted game. **Start Game** [hosts it as it is, or starts it as a local game](game-modes.md#starts-and-loads).
- **A line beside the buttons says which kind starts.** Offline, it says that a local game starts if Civ VI can't host, because the game [can still host after a drop](../../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans). Its tooltip says how to go online.
- **Each choice goes into the game's configuration at once.** The lobby reads its rows back from there, the seats too.
- **The choices reset when you close the lobby.** The main menu [sets up a single-player game](../../../findings/lua/front-end/joining-screen.md#what-we-know-now) each time it shows. The lobby starts from the defaults only when it finds a game that isn't a hosted one.
- **The setup stays as it is during a launch.** A lobby that shows again while the game is in a session changes nothing.

## Layout

The seats are on the left and the settings are on the right, as in the game's **Advanced Setup**. Each side scrolls by itself, so you see the seats and the settings at once.

The seats get the wider side, because a row also holds the player type and the difficulty. The window is 78% of the screen's width, and it follows a change of resolution.

The settings are in two columns when both fit beside the seats, and in one column when they don't. The window is at least 1,248 wide, so on a narrower screen the seats lose their right edge.

Each column's options are centered under its header. The settings share a left and a right edge, and each label sits just left of its control, as on the game's setup screens.

## Names

Every person and every agent has a name, a single agent too. An AI's seat has none, because the game shows its leader.

The name is the game's own: [`NICK_NAME`](../../../findings/tuner/player-names.md#what-we-know-now) in the seat's configuration, so the game's screens show it and it saves with the game.

In a [local game](game-modes.md#local), those screens [show the leader's name](../../../findings/tuner/player-names.md#in-a-single-player-game) instead. The state that an agent reads still has the name you typed.

### Name boxes

Each seat has a name box under its player dropdown, as every row of the game's staging room has a name.

| Seat | Dropdown | Name box |
| --- | --- | --- |
| Yours | **Human**, off | **You**, off. The game gives you your multiplayer name when it hosts, and the lobby can't read it before that |
| Another person's | On | Their name, which you can edit |
| An agent's | On | Empty, with the hint **Leader's name**, or the name that you type |
| An AI's | On | **Computer**, off, in your game's language. It is only a label, so the AI isn't renamed |

- **A name counts as soon as you leave the box,** with Enter or a click elsewhere, **Start Game** included. Esc drops what you typed and keeps the lobby open.
- **A box with only spaces is empty.**
- **A seat loses its name when its player changes,** such as from a person to an agent.
- **A hint is a label under the text,** because the game's text boxes have none. It hides while the box has text.

### People

- **A person starts as Player 2, Player 3, and so on,** in your game's language. You are the first person, so the others count from 2.
- **The default names are numbered again when a seat changes,** as in hotseat. A name that you typed stays, and isn't counted.
- **A box that you clear goes back to the default name.**

### Agents

An agent has the name that you type in the lobby. With none, it has its leader's name, in your game's language.

- **The agent players mod sets the leader's name when a game loads,** not in the lobby, because a random leader has no name there yet.
- **It names only a seat that has no name.** A load keeps the name, and an older save gets one.
- **It broadcasts each name.** The gameplay side writes the notifications, and it [keeps the old name](../../../findings/tuner/player-names.md#changing-a-name-in-a-running-game) without a broadcast.

## Leaders

Each seat has the leader and color dropdowns of the game's **Create Game** screen, laid out like a player's row in the staging room.

- **You choose for every seat,** agents and other people too. The game [locks the human seats](../../../findings/lua/front-end/setup-leaders.md#what-we-know-now) before the host, so the lobby replaces those rules in its own Lua state. No one else can be in the game yet.
- **A seat can draw from a leader pool.** **Start Game** asks first when a pool has fewer leaders than seats, as **Create Game** does.
- **Start Game is gray while a seat's leader isn't allowed,** such as when two seats have the same one.

## Difficulty

Each seat has a [difficulty](../sweat-level.md#difficulty) dropdown, yours and the agents' too, as in the staging room. It starts at Prince, the game's default, and it stays when you change the seat's player.

## Game settings

Beside the seats, the lobby shows the settings of the game's **Host Game** screen.

- **The game's own scripts draw them.** They make a control for each row in the [setup database](../../../findings/lua/front-end/game-setup.md#what-we-know-now), so a setting that another mod adds there shows too.
- **Four settings are hidden.** **Private Game** stays on, and the lobby's own [turn style](game-modes.md#turn-styles) takes the place of **Turn Mode**. **Game Name** and **Kick Voting** only matter in an [online game](game-modes.md#online), so they keep the game's defaults.
- **City-states, natural wonders, and leader pools open the game's own windows.** So does [any other list](../../../findings/lua/front-end/setup-pickers.md#what-we-know-now) that another mod adds.
- **The map size sets the number of seats,** with no limit of 8. A bigger map adds AI seats. A smaller one removes the last seats, and what you picked for them, people and agents too.
- **Start Game is gray while a setting is wrong.** Its tooltip says so.
- **Start Game asks first when there are too few city-states** for the count you set, as the **Host Game** screen does.

The lobby changes the game's setup functions only in its own Lua state. The game's screens, and other mods' screens, keep theirs.

## Menu entry

The agent players mod replaces `Test.lua`, an empty screen that the game always loads, and adds the menu entry [from there](../../../findings/lua/front-end/menu-entry.md#what-we-know-now). The game's `MainMenu.lua` stays as it is.

`Test.lua` adds the entry, opens the lobby, and [starts the games](game-modes.md#starts-and-loads). The lobby's own script sets up the game.

Each file of the mod's that a front-end script includes is also in the modinfo's in-game `SentientSystemsAgents_SharedScripts`. Otherwise, `include` [finds nothing after a game](../../../findings/lua/front-end/mod-lua.md#what-we-know-now), and the lobby can't start another one. A Lua test checks the list.

## Personality and sweat level

Each **Agent** seat also gets a dropdown for personality and one for [sweat level](../sweat-level.md).

The personality dropdown has a **Random** option. The game picks a personality for it when the game starts, and the pick saves with the game, so the agent keeps it for the whole game. The bridge always gets a named personality.

## Decisions

| Decision | Reason |
| --- | --- |
| **Agent** is a label over a human seat | The engine's slot types are fixed enums |
| **Agent** is set in a lobby of the mod's own | Single player [has no player-type dropdown](../../../findings/lua/setup-screen/slot-options.md), and the lobby also sets the turn style and picks the kind of game |
| The other people and the agents have default names, not empty ones | With no name, the game's notifications [leave out who acted](../../../findings/tuner/player-names.md#results) |
| Every seat has a name box, and yours and an AI's are off | Each row then has the same layout, so the dropdowns line up. A box only on some rows moved their dropdowns, and a row with none looked like a player that can't have a name |
| The game's configuration holds the choices, not the lobby | The game's setup scripts read and write it, so a setting from the game or another mod works beside the seats. A second copy could differ from the game that starts |
| The lobby lists the settings that it hides, not the ones that it shows | Other mods' settings work with no code for them, and a game update can't leave the list out of date |
| The agent players mod holds the lobby, not core | The advisors mod doesn't need it |
| The menu entry comes from a replaced `Test.lua`, not a replaced `MainMenu.lua` | A replaced `MainMenu.lua` [can't load the game's](../../../findings/lua/front-end/menu-entry.md#what-we-know-now), so it needs a full copy that a game update makes stale. When another mod replaces it too, only one copy runs |
| **Random** resolves to a personality when the game starts, not in the bridge | A personality stays the same for the whole game, through bridge restarts and reloads, as a random leader does |
