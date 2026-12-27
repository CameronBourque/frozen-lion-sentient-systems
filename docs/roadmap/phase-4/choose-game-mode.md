# Choose the game mode

Test the turn styles and a game beside two real agents, then choose the game mode for you and several agents. Part of [phase 4](README.md).

You pick the turn style of a game, so the game mode has to support more than one:

| Turn style | Who plays when |
| --- | --- |
| Simultaneous | You and the agents play at the same time |
| Dynamic | The same, but players at war with each other play one at a time |
| One at a time | Each player waits for the one before, as in hotseat |

Several people on one computer share its screen, so they need one at a time. Online multiplayer may come later. There, each computer has one person, so the seats of an online game can't include a second person on the same computer.

## Tasks

1. **Turn styles.** With scripted agents, test which styles each kind of game can run. Host a game as [human-seats.md](../../findings/tuner/human-seats.md#method) says, and start a local game as [local-human-seats.md](../../findings/tuner/local-human-seats.md#method) says.

   - **Dynamic.** Set `TURN_PHASE_TYPE` to `TURNPHASE_DYNAMIC` before the host. Check whose turn is active at peace, and after an agent declares war on you.
   - **One at a time in a hosted game.** Try `TURNPHASE_SINGLEPLAYER`. If the turns are still active together, hold each agent's orders until the turn before it ends, and check that the round ends.
   - **Simultaneous in a local game.** Set `TURNPHASE_SIMULTANEOUS`. If the turns are active together, check whether an AI's request to an agent still stops the round without our DLL.
   - **A second person.** In a hosted game, switch from you to a second person's seat when your turn ends, and back on the next turn. Check that neither seat goes to the native AI.

   Commit: `docs: test the turn styles`.
2. **Real agents beside you.** Play 10 turns of a hosted game with simultaneous turns and two agents that a model plays, with units of yours near an agent's.

   Use a copy of the core mod that reads the agent mark, keeps `requestedTurn` for each player, ends the agents' turns after yours, and ends your turn again when an agent's order reopens it.

   Record how long you wait after each end turn, how long each agent plays, each order that failed because something moved, and anything that interrupted you. Commit: `docs: test real agents beside you`.
3. **Game mode.** In [slot-type.md](../../design/agents/slot-type.md#game-modes), fill in the game mode and the turn styles for each mix of players, and add the decision and its reason. Say what changes for several people on one computer, and what an online game would change.

   Prefer one kind of game that runs every turn style. If a hosted game can play one at a time, choose it, because it needs no DLL. If it can't, weigh a local game with our DLL for that style.

   Weigh these against agents in computer slots of a single-player game:

   - **Waiting.** One agent took [about 35 s a turn](../../findings/agent-runs/mvp-gate/README.md#the-game). One at a time, you wait for every agent.
   - **The connection.** A hosted game needs the 2K account to start, as [offline-hosting.md](../../findings/tuner/offline-hosting.md) shows. The agents' models need a connection in every game mode.
   - **Strangers.** No one who owns Civ VI has tried to [find or join a hosted game](../../findings/tuner/hosted-game-search.md#questions).
   - **The DLL.** A local game needs it, or [an AI's deal](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) to an agent stops the round for good. What it costs is in [risks.md](../../risks.md) and [other-mods.md](../../findings/dll/other-mods.md).
   - **Late switches.** Every game mode has the [pause](../../findings/lua/computer-slots/switch-pause.md). Say how your panels stay hidden or covered without the [panels override](../../findings/lua/computer-slots/stall-cause.md#which-fix-it-comes-with).
   - **Deals.** In computer slots, the native AI [answers some deals](../../findings/actions/diplomacy/between-held-back-players.md) for the agents.

   Commit: `docs: choose the game mode for you and several agents`.
4. **Risks.** In [risks.md](../../risks.md), settle the hotseat risks, and add any risk the tests found. Commit: `docs: update the risks from the game mode tests`.

If the tests show that an agent can play neither a human seat nor a computer slot, or that a deal between two agents can't be settled, stop here, and plan the rest of the phase again from the fallbacks in [risks.md](../../risks.md).

## Done when

A finding says which turn styles each kind of game runs, and another gives your waits beside two real agents. [slot-type.md](../../design/agents/slot-type.md) has no open game mode, and [risks.md](../../risks.md) has no open hotseat risk.

## Record

- [findings/tuner/turn-styles.md](../../findings/tuner/turn-styles.md): the turn styles of each kind of game, and the second person.
- [findings/tuner/turn-style-data.md](../../findings/tuner/turn-style-data.md): every turn style in a local game.
- [findings/tuner/shared-saves.md](../../findings/tuner/shared-saves.md): one load menu for both kinds of save.
- [findings/tuner/autosaves.md](../../findings/tuner/autosaves.md): autosaves in a folder of the mod's own.
- [findings/agent-runs/beside-you.md](../../findings/agent-runs/beside-you.md): the 10 turns beside two agents.
- [design/agents/slot-type.md](../../design/agents/slot-type.md): the game mode and the turn styles.
- [risks.md](../../risks.md): the settled and new risks.
