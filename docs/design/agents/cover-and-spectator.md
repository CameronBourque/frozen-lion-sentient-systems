# Cover card and spectator mode

What a human sees while agents play. When one person plays, their own screen stays up while agents play. When several do, a card hides each player's view from the others. In agent-only games, spectator mode lets you watch.

## Your own screen

When you are the only person in the game, your screen stays yours while an agent is the local player. A card on every round would interrupt a single-player game.

The local observer, the camera, the unit flags, and [the panels that are always up](#your-panels) stay with you. The notifications become the agent's for some seconds late in a game.

What each fix does is in [findings/tuner/your-screen-switch.md](../../findings/tuner/your-screen-switch.md#the-fixes).

The fixes hold at the end of the round. An agent's deals and peace offers use the same switches, as [deals-and-wars.md](deals-and-wars.md) says, so none interrupts your turn. Its wars need no switch.

### The viewer

The viewer is the person whose screen it is. A switch to an agent keeps the viewer, and a switch to a person makes that person the viewer. So a switch names two players: the one who gets the seat, and the viewer.

Each fix reads the viewer, not the local player, which is the agent during a switch. Anything the viewer can't see stays hidden, such as an agent's unit flags.

### Your panels

Each of the game's panels asks who the local player is. So during a switch, it would show the agent's gold, research, and scores.

`UI/SentientSystemsAgents_ViewerPanel.lua` makes a panel read the viewer instead, then loads the game's own script for the expansion in play. Four panels start from it, and each has a file that replaces the game's: the top panel, the leaders' scores, the world tracker, and the turn button.

- **The turn button sends nothing during a switch.** It shows your turn, but a request would act for the agent in the seat.
- **The notification panel stays the game's.** With the same change there, late games [crashed or froze](../../findings/lua/computer-slots/stall-cause.md#which-fix-it-comes-with). The next step is in [tech-debt/notifications-at-a-switch.md](../../tech-debt/notifications-at-a-switch.md).
- **Other screens stay the game's too,** but for [the leader screen](#leader-screen). One that you open during a switch can show the agent's values until your seat is back.

Only a game from the lobby loads them.

### Leader screen

The game opens the leader screen for each statement to or from the local player. So during a switch, it would open for the agent's deals and the requests that it answers.

`UI/SentientSystemsAgents_DiplomacyActionView.lua` starts from the same file as your panels, so the screen reads the viewer. It also ignores three of the game's events while an agent has the seat:

- **A statement.** The screen stays closed, also for a deal that the agent sends to you. Without this, that deal [froze the game](../../findings/actions/diplomacy/between-human-seats.md#between-two-agents). It waits for you as a notification.
- **The start and the end of a turn.** They are the agent's, and would turn your screen's buttons on or off.

It still hears that a session closed, so it can forget one of yours. The deal screen needs no change, because only the leader screen opens it.

The game's script loads no extra files, so the mod replaces it, as it does the panels.

### Unit flags

The game shows a unit's flag when the local player sees the unit. So during a switch, it would show the agent's units on land you can't see, and its spies and submarines beside you.

`UI/SentientSystemsAgents_UnitFlagManager.lua` asks what the viewer sees instead, with the core mod's [visibility check](../core/mod/state.md#visibility):

- **When the game shows a flag,** it stays down if the viewer can't see the unit. The check covers every player's units, because an agent also sees its neighbors'.
- **When a unit moves,** its flag goes up or down by what the viewer sees at that moment. The game [sends no event for some moves, and sends others too early](../../findings/tuner/local-screen.md#what-we-know-now).
- **At a switch,** the flags stay as they are while the viewer stays the same. The game takes them all down, so yours would blink.

The game's script loads no extra files, so the mod replaces it with a file that includes it. With the Barbarian Clans mode on, it includes the mode's script, which keeps the bribe and incite icons. Only a game from the lobby loads it.

### An agent's Great Wall

One thing of an agent's still shows. When an agent plays China, its Great Wall shows through your fog during its switch, and a piece on land you haven't explored can stay afterward.

The game's renderer gets the wall wrong when the view changes twice in one frame, as each switch does. A second pair of changes can put it right, but a late game [crashed with one](../../findings/tuner/great-wall.md#the-crash), so the mod leaves the wall alone. The next step is in [tech-debt/great-wall-under-fog.md](../../tech-debt/great-wall-under-fog.md).

### The pause at a switch

The game builds every city banner again when the local player changes. With the Barbarian Clans mode on, its banner script reads the game's color files again for each one, which [pauses a late game for about 4 s](../../findings/lua/computer-slots/switch-pause.md#the-first-pause).

`UI/CityBannerManager_SentientSystemsAgents.lua` skips those color calls inside the banner script's `OnLocalPlayerChanged`. A switch changes no color. A new city still makes the calls, because it needs them.

The game's script loads every imported file whose name starts with `CityBannerManager_`, so the file replaces nothing and works beside other mods. Only a game from the lobby loads it.

### Game over screen

The game shows its end screen to the local player, which is the agent during a switch. `UI/EndGameMenu_SentientSystemsAgents.lua` makes the screen read the viewer, and decides which defeat ends the game:

- **A defeat shows only when the last person is defeated.** An agent's or a native AI's defeat shows nothing. With several people, the first to be defeated sees nothing until the others are too.
- **Every win shows,** a person's, an agent's, or a native AI's. You see it as your victory or your defeat.

The game's script loads every imported file whose name starts with `EndGameMenu_`, so the file replaces nothing. Only a game from the lobby loads it.

## Cover card

When several people share the computer, a full-screen card covers the screen at each change of player. One person's game never shows it.

- **Between two people,** the card names the next one and waits for a click on **Ready**. The game has [nothing of its own](../../findings/tuner/turns/turn-styles.md#a-second-person) there, and shows the next person's view at once.
- **While an agent is the local player,** the card reads "Montezuma is thinking". A few seconds of an agent's view would show its unit positions.

The card goes up before the switch. It comes down once the view of the person who plays next is drawn, which late in a game is about 5 s after the switch.

Most of an agent's orders act with no switch, and nothing of theirs shows on your screen. The person who played last can keep looking at their own view then, so those orders need no card. See [findings/tuner/your-screen.md](../../findings/tuner/your-screen.md#what-we-know-now).

The card doesn't fix the Government screen, which keeps the last player's policies after a switch, unlike the rest of the view.

The agent players mod needs a handler on `Events.LocalPlayerChanged` that refreshes it, or a person sees another player's policies. See [findings/lua/computer-slots/second-person.md](../../findings/lua/computer-slots/second-person.md#what-we-know-now).

## Spectator mode

Spectator mode is a game setup option. It unlocks only when every player is an agent. When it is on, the agent pauses between actions and the camera pans to each unit before it moves. When it is off, the agent plays at full speed under the cover card.

## Map reveal

A button switches the view between the full map and the current player's real view. The reveal must change rendering only. Some reveal mods mark tiles as revealed in the player's game data.

That changes gameplay, not only rendering. FireTuner's **Reveal All** is one of them: it writes the player's visibility data, and **Unreveal All** leaves every tile revealed.

See [findings/state/tile-visibility.md](../../findings/state/tile-visibility.md#firetuners-map-reveal). The local observer view is the method to test first. See question 1 in [state/tile-visibility.md](../../findings/state/tile-visibility.md#questions). Test the chosen method before you use it.

## Decisions

| Decision | Reason |
| --- | --- |
| Your own screen stays up when you are the only person | A card on every round would interrupt a single-player game |
| A switch names the viewer apart from the player who gets the seat | The game's UI states can't tell whose screen it is: [`Game.GetLocalObserver()` returns the agent there](../../findings/lua/computer-slots/kept-view.md#what-we-know-now) |
| Only the four panels that are always up read the viewer | You see them at every switch. Each panel more is a script that can clash with another mod's |
| The leader screen skips an agent's events, and reads the viewer | Reading no player during a switch also keeps it closed, but the game's script reads that player's data with no check, and would raise an error |
| The notifications show the agent's for some seconds late in a game | The change that keeps the panels yours comes with crashes and freezes there |
| An agent's Great Wall shows through your fog | It is a bug in the game's renderer, out of reach of our DLL. Changing the view again to put it right came with a crash late in a game, and a wall drawn wrong is better than a crash |
| Every player's flags follow the viewer, not only the agents' | At its switch, an agent also brings up the flags of the neighbors and barbarians that it sees |
| An agent's defeat shows no game over screen, but a native AI's win does | The game goes on for you after the one, and is over for you after the other |
| The mod replaces the unit flag script | The script loads no extra files. Another mod that replaces the same script may not work beside it |
| The color calls are skipped in a switch only, not in the whole game | A new city needs them to get its colors |
| Cover card between two people, and while an agent is the local player, when several people play | Each view would show a player's positions to someone else |
| No status line on the card | It is up for a few seconds at each switch, and the bridge would need a way to write to it |
| No cover card while agents in human seats act with no switch | Nothing of theirs shows on your screen |
| Spectator mode only in agent-only games | An agent's view would show you its positions |
