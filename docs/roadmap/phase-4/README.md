# Phase 4: You and several agents

This phase adds games with a human and several agents, the **Agent** option in a lobby of the mod's own, the cover card, and memory snapshots that survive reloads.

**Gate.** You play a game against two agents, with at least one reload to an earlier save.

## Starting point

One agent plays the human slot of a single-player game, and the core mod picks the human players as agent players. The game closes the tuner in hotseat, so hotseat can't hold you and an agent. See [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#hotseat).

The steps go in order of importance. They first test an agent in a computer slot, the ways a game of the mod's own could start, deals between held-back players, a second person in single player, and the human player apart from the view.

That last test found a way to host a game with several human seats and the tuner open, so the next tests put agents in human seats. The last tests before the choice repeat the main ones in a local game, which needs no connection.

Some of those local game tests use a DLL of our own, for what Lua can't fix there. One checks that it works beside other DLL mods.

Then they test the turn styles, which you pick for each game, and a game beside two real agents.

From those tests they chose the [game mode](../../design/agents/slot-type.md#game-modes): agents in human seats, in a lobby of the mod's own. The build steps up to the autosaves are planned for that mode. The later ones are still written for computer slots, and planning them rewrites them.

Next they build what the gate needs: two agents, then the reload. The steps that no other step needs come last.

Design: [agents/slot-type.md](../../design/agents/slot-type.md), [agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md), [memory.md](../../design/memory.md#checkpoint-ids), [agents/prompt.md](../../design/agents/prompt.md#across-turns), [core/bridge/logs.md](../../design/core/bridge/logs.md).

## Steps

The `#` column sets the order, and a step's file has no number. A step is one pull request, and its tasks are its commits. The done steps are in [done/](done/README.md).

| # | Step | Covers | Pull request title | Status |
| --- | --- | --- | --- | --- |
| 1 | Agent in a computer slot | Holding back the native AI for one civ | `docs: test an agent in a computer slot` | Done. See [computer-slots.md](done/computer-slots.md#agent-in-a-computer-slot) |
| 2 | Requests for another player | Which requests act for a player who isn't the local player | `docs: test requests for another player` | Done. See [computer-slots.md](done/computer-slots.md#requests-for-another-player) |
| 3 | Computer slot turns | When a computer player's turn starts, and whether it can wait for an agent | `docs: test when a computer slot agent plays` | Done. See [computer-slots.md](done/computer-slots.md#computer-slot-turns) |
| 4 | Computer slot diplomacy | What an AI sends a computer player in place of a leader screen | `docs: test diplomacy with a computer slot` | Done. See [computer-slots.md](done/computer-slots.md#computer-slot-diplomacy) |
| 5 | Setup screen game mode | Whether a mod adds a game mode to the setup screen with data alone | `docs: test a game mode on the setup screen` | Done. See [setup.md](done/setup.md#setup-screen-game-mode) |
| 6 | Agent option test | How to mark a player as an agent, an **Agent** choice in each slot, and the mark saved with the game | `docs: test an Agent option on the setup screen` | Done. See [setup.md](done/setup.md#agent-option-test) |
| 7 | Front-end screen hook | Whether a replaced front-end screen loads a mod's Lua | `docs: test a front-end screen hook` | Done. See [setup.md](done/setup.md#front-end-screen-hook) |
| 8 | Game hosted by the bridge | The bridge sets up marked slots and hosts a game, with no setup screen | `docs: test a game hosted by the bridge` | Done. See [setup.md](done/setup.md#game-hosted-by-the-bridge) |
| 9 | Deals between held-back players | Whether the native AI answers a deal sent to a held-back player, and whether a deal can wait for its receiver's turn | `docs: test deals between held-back players` | Done. See [computer-slots.md](done/computer-slots.md#deals-between-held-back-players) |
| 10 | Two people in single player | Whether the view follows the human player to a second person, and the freeze after a switch | `docs: test a second person playing a held-back player` | Done. See [computer-slots.md](done/computer-slots.md#two-people-in-single-player) |
| 11 | Player apart from the view | Whether the human player can move to an agent while the view stays with you, and the tuner in a hosted game with two humans | `docs: test the player apart from the view` | Done. See [human-seats.md](done/human-seats.md#player-apart-from-the-view) |
| 12 | Saves in human seats | Loading a game with agents in human seats, with the tuner open | `docs: test saves with agents in human seats` | Done. See [human-seats.md](done/human-seats.md#saves-in-human-seats) |
| 13 | Long games in human seats | The agents' turn end late in a game, and with more agents | `docs: test long games with agents in human seats` | Done. See [human-seats.md](done/human-seats.md#long-games-in-human-seats) |
| 14 | Deals in human seats | Deals between you and an agent, and between two agents | `docs: test deals between human seats` | Done. See [human-seats.md](done/human-seats.md#deals-in-human-seats) |
| 15 | War and AI requests in human seats | War and peace from an agent, and where an AI's request to it goes | `docs: test war and AI requests in human seats` | Done. See [human-seats.md](done/human-seats.md#war-and-ai-requests-in-human-seats) |
| 16 | Empire choices in human seats | Policies, government, envoys, and World Congress votes from an agent's seat | `docs: test empire choices in human seats` | Done. See [human-seats.md](done/human-seats.md#empire-choices-in-human-seats) |
| 17 | Your screen in human seats | What you see of an agent, and whether the cover card is needed | `docs: test your screen with agents in human seats` | Done. See [human-seats.md](done/human-seats.md#your-screen-in-human-seats) |
| 18 | Agent turn beside yours | What an agent misses while you're the local player, and ending your turn before it | `docs: test an agent's turn beside yours` | Done. See [human-seats.md](done/human-seats.md#agent-turn-beside-yours) |
| 19 | Lobby of the mod's own | A menu button that opens a lobby with human, agent, and AI seats, and starts the game | `docs: test a lobby of the mod's own` | Done. See [setup.md](done/setup.md#lobby-of-the-mods-own) |
| 20 | Private and offline hosting | Who can find or join the hosted game, and playing offline | `docs: test private and offline hosting` | Done. See [setup.md](done/setup.md#private-and-offline-hosting) |
| 21 | Deals and wars in a local game | Deals, wars, peace, and AI requests when the players take their turns one at a time | `docs: test deals and wars in a local game` | Done. See [local-game.md](done/local-game.md#deals-and-wars-in-a-local-game) |
| 22 | Notices in a local game | A notification of the mod's own for an agent's offer or war, and what an AI asks an agent while the AIs play | `docs: test notices in a local game` | Done. See [local-game.md](done/local-game.md#notices-in-a-local-game) |
| 23 | DLL loader test | A DLL of our own that loads with the gameplay DLL and hooks one function | `docs: test a DLL loader of our own` | Done. See [dll.md](done/dll.md#dll-loader-test) |
| 24 | Request hook test | An AI's request to an agent that no longer stops the round, and waits for the agent's turn | `docs: test a hook on AI requests` | Done. See [dll.md](done/dll.md#request-hook-test) |
| 25 | DLL compatibility test | Our DLL beside other mods that load a DLL | `docs: test our DLL beside other DLL mods` | Done. See [dll.md](done/dll.md#dll-compatibility-test) |
| 26 | Long local game | The agents' turn ends late in a local game, and your screen | `docs: test a long local game` | Done. See [local-game.md](done/local-game.md#long-local-game) |
| 27 | Choose the game mode | The turn styles, 10 turns beside two real agents, the game mode, and the risks | `docs: choose the game mode for you and several agents` | Done. See [game-mode.md](done/game-mode.md#choose-the-game-mode) |
| 28 | [Plan the build steps](plan-build-steps.md) | How the **Agent** option is built, and the build steps for the chosen game mode | `docs: plan the build steps for the game mode` | |
| 29 | [Agent players mod](agent-players-mod.md) | The mod itself, the tools for a second mod, and what two mods can share | `feat(agents): add the agent players mod` | |
| 30 | [Lobby](lobby.md) | The **Sentient Systems** entry in the main menu, and a lobby with a row for each seat | `feat(agents): add a lobby to the main menu` | |
| 31 | [Hosted game](hosted-game.md) | A private hosted game started from the lobby, and a message when the game refuses | `feat(agents): start a hosted game from the lobby` | |
| 32 | [Agent option](agent-option.md) | The **Agent** option in each seat of the lobby, and the mark saved with the game | `feat(agents): add the Agent option to the lobby` | |
| 33 | [Player list](player-list.md) | The agent players mod tells core which players are agents, in place of the human players | `feat: pick agent players from the lobby's marks` | |
| 34 | [Game settings in the lobby](lobby-settings.md) | Leaders, map, size, speed, difficulty, and city-states | `feat(agents): choose the game settings in the lobby` | |
| 35 | [Turn styles](turn-styles.md) | Simultaneous, dynamic, and one at a time, picked in the lobby | `feat(agents): choose the turn style in the lobby` | |
| 36 | [Saves in the lobby](lobby-saves.md) | A folder for the mod's saves, and a load from the lobby | `feat(agents): save and load games from the lobby` | |
| 37 | [Autosaves](autosaves.md) | The mod's own autosaves, and the game's turned off in the mod's games only | `feat(agents): autosave the mod's games` | |
| 38 | [Native AI held back](native-ai-held-back.md) | No native AI for an agent player in a computer slot | `feat(core): hold back the native AI for agent players` | |
| 39 | [Actions for the playing player](actions-for-playing-player.md) | Every action refuses for a player who isn't the one playing | `fix(core): refuse actions for players who aren't playing` | |
| 40 | [Agent turns in a computer slot](agent-turns-in-computer-slot.md) | The agent plays a computer slot's turn before the turn ends, and metrics once per game turn | `feat(core): play agent turns in computer slots` | |
| 41 | [Leader screens in a computer slot](computer-slot-leader-screens.md) | Agents told apart from AIs by the mark in diplomacy, and leader screens answered through the MCP tools in a computer slot | `fix(core): tell agents and AIs apart by the mark in diplomacy` | |
| 42 | [Game over for every agent](game-over-for-every-agent.md) | Game over once every agent player in the game is defeated | `fix(core): end the run only when every agent player is defeated` | |
| 43 | [Saved game property](saved-game-property.md) | Whether a game property survives a save and reload, for checkpoint IDs | `docs: test game properties in saves` | |
| 44 | [Checkpoint IDs](checkpoint-ids.md) | The core mod's gameplay script, a new ID after each agent turn, and the ID sent to the bridge | `feat(core): write a checkpoint ID after each agent turn` | |
| 45 | [Memory snapshots](memory-snapshots.md) | A snapshot for each checkpoint ID, a restore on load, and no stale memory rule | `feat(core): restore agent memory from the save's checkpoint` | |
| 46 | [Checkpoint ID in metrics](checkpoint-in-metrics.md) | The checkpoint ID on each metrics line | `feat(core): add the checkpoint ID to the metrics line` | |
| 47 | [Bridge window in the game](in-game-bridge-window.md) | Whether the bridge window's controls could live in a panel in the game | `docs: test bridge controls in the game` | |
| 48 | [Cover card](cover-card.md) | A card over the map during agent turns while a human plays | `feat(agents): cover the map during agent turns` | |
| 49 | [Fog of war check](fog-of-war-check.md) | Each agent's state holds only what its player can see | `docs: check that agents see only their own fog of war` | |
| 50 | [Logs command](logs-command.md) | A `logs` command that filters a log file by level, event, and player | `feat(core): filter log files with a logs command` | |
| 51 | [State ordered for the cache](cache-ordered-state.md) | The parts of the state that rarely change first, and the measured saving | `feat(core): order the state for the prompt cache` | |
| 52 | [Phase 4 gate](gate.md) | You play against two agents, with a reload to an earlier save | `docs: record the phase 4 gate` | |
| 53 | [Close out phase 4](close-out.md) | Update the docs, and release core | `docs: close phase 4` | |

These steps depend on others:

- Requests for another player, computer slot turns, and computer slot diplomacy need an agent in a computer slot, and run with its way of holding back the native AI.
- The setup screen game mode, the **Agent** option test, and the front-end screen hook need no other step, so they can run beside the computer slot tests. The game hosted by the bridge needs an agent in a computer slot and the **Agent** option test.
- Deals between held-back players and two people in single player need an agent in a computer slot, and run with its way of holding back the native AI. They need no other step, so they can run beside each other.
- The player apart from the view needs two people in single player for its late-game save and stall timing.
- The human seat tests and the hosting tests need the player apart from the view, and host the game the way it found. They need no other step, so they can run in any order.
- The local game tests need the lobby of the mod's own, which found how a local game gets human seats. The notices come after the deals and wars, which found what is missing. The long local game comes after both, because a deal that can't be settled ends the tests.
- The DLL loader test needs no other step. The request hook test needs its DLL, and the DLL compatibility test needs the hooks of both. The long local game comes after all three, because a hook can change how its rounds end.
- Choosing the game mode needs every test before it, and planning the build steps needs the game mode. Every build step after them follows their choices.
- The steps from the agent players mod to the player list go in order, because each one needs the one before it.
- The game settings in the lobby need the hosted game. No other step needs them, so they can run beside any later step.
- The turn styles and the saves in the lobby need the **Agent** option, because both depend on which seats are people. The autosaves need the saves in the lobby.
- The native AI held back needs the player list. Actions for the playing player need no build step. Agent turns in a computer slot need both. Leader screens in a computer slot need the player list, and agent turns in a computer slot for the check through the MCP tools.
- Actions for the playing player are checked with tests and direct calls from the tuner. Agent turns in a computer slot check a full turn through the MCP tools, because an agent in a computer slot gets no turn before that step.
- Game over for every agent needs the player list, because the chosen game mode decides which side owns the rule.
- Checkpoint IDs need the saved game property and agent turns in a computer slot, because the ID is written when an agent turn ends. Memory snapshots follow them. The checkpoint ID in metrics needs checkpoint IDs and the metrics written once per game turn.
- The cover card needs agent turns in a computer slot, and the bridge window in the game for its status line. The fog of war check needs actions for the playing player and agent turns in a computer slot.
- The logs command and the state ordered for the cache need no other step, so they can run beside any step.
- The gate needs every step before it.

## Commits and pull requests

Each task in a step file is one commit, and the task names its subject line. Each commit holds its own tests and passes `npm run lint`, `npm run coverage`, `npm run typecheck`, and `npm run check-docs` by itself. Titles follow [rules/commits.md](../../rules/commits.md).

A commit that changes a design also updates the files in the step's `## Record`. A test step changes only docs, and deletes any test copy of the mod and any probe script before its last commit.
