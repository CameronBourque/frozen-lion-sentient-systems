# Local game

Start and load a game as a local one when a hosted game can't start. Part of [phase 4](README.md).

What differs from a [hosted game](done/agent-players-mod.md#hosted-game) is in [game-modes.md](../../design/agents/slot-type/game-modes.md#local).

## Tasks

1. **Live check.** Record when the mod can set the seats, and what the setup and the names keep, in [local-human-seats.md](../../findings/tuner/local-human-seats.md#from-a-hosted-games-setup). Commit: `docs: test a local game's seats, setup, and names`.
2. **Seats.** As the UI script loads, make the marked seats human with the function that already [keeps them human](../../design/agents/turn-loop/turn-ends.md#the-local-seat) after a switch. Do it at each start and load of a local game.

   Start the game from the tuner. Check that `AGENT_TURN` prints for each agent on the first turn, and what the game's screens show for a typed name. Commit: `feat(agents): give agents human seats in a local game`.
3. **Old end turns.** Keep [no note in core](../../design/architecture/held-requests.md) of a held end turn, with a Lua test. One from a seat that isn't human yet never goes out, and core then skips the agent's next one, so [the round stops](../../findings/dll/status.md#results).

   Commit: `fix(core): hold an agent's end turn after one that never went out`.
4. **Menu script.** Import every file that the menu script includes [in every game too](../../design/agents/slot-type/agent-option.md#menu-entry), with a Lua test. Otherwise nothing starts or loads a game after an exit, and the load in the pause menu can't work. Commit: `fix(agents): start games from the lobby after an exit`.
5. **Start and load.** In `SentientSystemsAgents_GameStart.lua`, try a hosted game, and start a local one when the host is refused. One function picks the kind for a new game, a load from the lobby, and a load that the main menu finishes.

   For a new local game, set your slot to `SS_TAKEN` and [change only the game mode](../../findings/tuner/local-human-seats.md#from-a-hosted-games-setup), so the lobby's choices stay. Host it with `SERVER_TYPE_NONE`. With Steam offline, check that the refused host changes none of them.

   Keep **Start Game** and **Load Game** on with no connection, in place of the [gray buttons](done/agent-players-mod.md#hosted-game). Say in the lobby which kind starts. Commit: `feat(agents): start a local game when hosting fails`.
6. **Version check in the lobby.** Before a local game with a second human seat, check the game's version, as [dll/hooks.md](../../design/agents/dll/hooks.md#when-the-hooks-arent-on) describes. Commit: `feat(agents): check the game's version before a local game`.
7. **Message in game.** Show the message that [dll/hooks.md](../../design/agents/dll/hooks.md#when-the-hooks-arent-on) describes, with a Lua test for each row of its table. With only you and the native AI, show none. Commit: `feat(agents): say why a local game can't run`.
8. **Load in the pause menu.** Turn on the mod's **Load Game** in a hosted game with no connection, which the [pause menu step](done/game-mode.md#load-in-the-pause-menu) leaves gray. The main menu then loads the save as a local game.

   In a local game, the game shows its own **Load Game**, so leave out the mod's. It opens the same load screen, which hands the save to the main menu too.

   With several people, take the game's button out of the menu, and turn off the quickload key. With one person, check that key. Commit: `feat(agents): load a game offline from the pause menu`.

## Done when

With Steam in offline mode, **Start** and **Load** bring you into a game with two agents in human seats, in each turn style. A save of a hosted game goes on as a local game, and back.

**Load Game** in the pause menu works offline, from a local game and from a hosted game whose connection dropped.

With another mod's DLL in the row, the message names that mod. With Civ6 Performance (Full) on, it says to turn off the mod with the plugin. With Steam online, the hosted game starts in both cases. A local game with only you and the native AI starts in both too, with no message.

## Record

- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#local): the local game as built.
- [findings/tuner/turns/turn-style-data.md](../../findings/tuner/turns/turn-style-data.md): anything the turn styles do differently.
- [findings/tuner/local-human-seats.md](../../findings/tuner/local-human-seats.md#questions): whether the setup stays as it was after a refused host.
