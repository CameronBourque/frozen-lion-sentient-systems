# Local game

Start and load a game as a local one when a hosted game can't start. Part of [phase 4](README.md).

What differs from a [hosted game](done/agent-players-mod.md#hosted-game) is in [game-modes.md](../../design/agents/slot-type/game-modes.md#local).

## Tasks

1. **Start and load.** When the host is refused, set the game up again with single-player defaults, and host it with `SERVER_TYPE_NONE`. Do the same for a load from the lobby. Say in the lobby which kind starts.

   Keep **Start Game** on with no connection, in place of the [gray button](done/agent-players-mod.md#hosted-game). Commit: `feat(agents): start a local game when hosting fails`.
2. **Seats.** After each start and load, [make the marked seats human](../../findings/tuner/local-human-seats.md#method). Check that `AGENT_TURN` prints for each agent on the first turn, and that the native AI gives no order first.

   Set them before an agent can end its turn. An end turn from a seat that isn't human yet never goes out, and core then skips the agent's next one, so [the round stops](../../findings/dll/status.md#results). Drop a held end turn when the agent's next turn begins, with a Lua test.

   Set each seat's name again too. A single-player game [loses a name set before the host](../../findings/tuner/player-names.md#in-a-single-player-game), and its screens show the leader's name. Check what they show for the other human seats. Commit: `feat(agents): give agents human seats in a local game`.
3. **Load in the pause menu.** Turn on the mod's **Load Game** in a hosted game with no connection, which the [pause menu step](done/game-mode.md#load-in-the-pause-menu) leaves gray. The main menu then loads the save as a local game.

   In a local game, the game shows its own **Load Game**, so leave out the mod's. It opens the same load screen, which hands the save to the main menu too.

   With several people, take the game's button out of the menu, and turn off the quickload key. With one person, check that key. Commit: `feat(agents): load a game offline from the pause menu`.
4. **Missing hooks.** Add the check in the lobby and the message in game that [dll/hooks.md](../../design/agents/dll/hooks.md#when-the-hooks-arent-on) describes, with a Lua test for each row of its table. With only you and the native AI, show neither. Commit: `feat(agents): say why a local game can't run`.

## Done when

With Steam in offline mode, **Start** and **Load** bring you into a game with two agents in human seats, in each turn style. A save of a hosted game goes on as a local game, and back.

**Load Game** in the pause menu works offline, from a local game and from a hosted game whose connection dropped.

With another mod's DLL in the row, the message names that mod. With Civ6 Performance (Full) on, it says to turn off the mod with the plugin. With Steam online, the hosted game starts in both cases. A local game with only you and the native AI starts in both too, with no message.

## Record

- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md#local): the local game as built.
- [findings/tuner/turns/turn-style-data.md](../../findings/tuner/turns/turn-style-data.md): anything the turn styles do differently.
