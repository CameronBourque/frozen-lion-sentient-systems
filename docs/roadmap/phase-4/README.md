# Phase 4: You and several agents

This phase adds games with a human and several agents, the **Agent** option in a lobby of the mod's own, the cover card, and memory snapshots that survive reloads.

**Gate.** You play against two agents in a hosted game and in a local one, each with at least one reload to an earlier save.

## Starting point

One agent plays the human slot of a single-player game, and the core mod picks the human players as agent players. The game closes the tuner in hotseat, so hotseat can't hold you and an agent. See [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#hotseat).

The steps go in order of importance. They first test an agent in a computer slot, the ways a game of the mod's own could start, deals between held-back players, a second person in single player, and the human player apart from the view.

That last test found a way to host a game with several human seats and the tuner open, so the next tests put agents in human seats. The last tests before the choice repeat the main ones in a local game, which needs no connection.

Some of those local game tests use a DLL of our own, for what Lua can't fix there. One checks that it works beside other DLL mods.

Then they test the turn styles, which you pick for each game, and a game beside two real agents.

From those tests they chose the [game mode](../../design/agents/slot-type/game-modes.md): agents in human seats, in a lobby of the mod's own. The build steps make a hosted game work first, then the local game that takes over when hosting fails.

Next they build what the gate needs: two agents, then the reload. The steps that no other step needs come last.

Design: [agents/slot-type/](../../design/agents/slot-type/README.md), [agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md), [agents/dll/](../../design/agents/dll/README.md), [memory.md](../../design/memory.md#checkpoint-ids), [agents/prompt.md](../../design/agents/prompt.md#across-turns), [core/bridge/logs.md](../../design/core/bridge/logs.md).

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
| 28 | Plan the build steps | How the **Agent** option is built, and the build steps for the chosen game mode | `docs: plan the build steps for the game mode` | Done. See [game-mode.md](done/game-mode.md#plan-the-build-steps) |
| 29 | Tools for a second mod | A mod link and a Lua test loader that work for more than one mod | `test: run the Lua tests for a second mod` | Done. See [agent-players-mod.md](done/agent-players-mod.md#tools-for-a-second-mod) |
| 30 | Agent players mod | The mod itself, and what two mods can share | `feat(agents): add the agent players mod` | Done. See [agent-players-mod.md](done/agent-players-mod.md#agent-players-mod) |
| 31 | Lobby | The **Sentient Systems** entry in the main menu, and a lobby with a row for each seat | `feat(agents): add a lobby to the main menu` | Done. See [agent-players-mod.md](done/agent-players-mod.md#lobby) |
| 32 | Hosted game | A private hosted game started from the lobby, and a **Start Game** that is off with no connection | `feat(agents): start a hosted game from the lobby` | Done. See [agent-players-mod.md](done/agent-players-mod.md#hosted-game) |
| 33 | Agent option | The **Agent** option in each seat of the lobby but yours, and the marks saved with the game | `feat(agents): add the Agent option to the lobby` | Done. See [agent-players-mod.md](done/agent-players-mod.md#agent-option) |
| 34 | Player list | The agent players mod tells core which players are agents, in place of the human players | `feat: pick agent players from the lobby's marks` | Done. See [agent-players-mod.md](done/agent-players-mod.md#player-list) |
| 35 | Single-player agent | Your seat named as an agent's only while a run or an MCP client plays it, and your popups left open otherwise | `feat(core): name the agent in single player` | Done. See [agent-players-mod.md](done/agent-players-mod.md#single-player-agent) |
| 36 | Game settings in the lobby | The game's multiplayer settings, other mods' settings too, and a leader and difficulty for each seat, in the look of the game's own setup screens | `feat(agents): choose the game settings in the lobby` | Done. See [agent-players-mod.md](done/agent-players-mod.md#game-settings-in-the-lobby) |
| 37 | Turn styles | Simultaneous, dynamic, and one at a time, picked in the lobby | `feat(agents): choose the turn style in the lobby` | Done. See [game-mode.md](done/game-mode.md#turn-styles) |
| 38 | Saves in the lobby | A folder for the mod's saves, and a load from the lobby | `feat(agents): save and load games from the lobby` | Done. See [game-mode.md](done/game-mode.md#saves-in-the-lobby) |
| 39 | Autosaves | The mod's own autosaves, and the game's turned off in the mod's games only | `feat(agents): autosave the mod's games` | Done. See [game-mode.md](done/game-mode.md#autosaves) |
| 40 | Load in the pause menu | A load from inside one of the mod's games, with no trip through the lobby | `feat(agents): load a game from the pause menu` | Done. See [game-mode.md](done/game-mode.md#load-in-the-pause-menu) |
| 41 | Held requests | An end turn, a peace, or a concert kept until the switch to its agent, and a war that needs no switch | `feat: hold an agent's requests until its switch` | Done. See [beside-you.md](done/beside-you.md#held-requests) |
| 42 | Agents' turn ends | The switch to each agent that is done after your turn, no second play of a turn it ended, and rounds that go on when a turn begins again | `feat(agents): end the agents' turns after yours` | Done. See [beside-you.md](done/beside-you.md#agents-turn-ends) |
| 43 | Agent orders beside you | Your ended turn stays ended while agents act, and an MCP client never plays your seat | `feat: let agents act beside you` | Done. See [beside-you.md](done/beside-you.md#agent-orders-beside-you) |
| 44 | Two agents in one game | Two agents played at once through one bridge, metrics once per game turn, and the player on each agent's log records | `fix(core): write the metrics once per game turn` | Done. See [beside-you.md](done/beside-you.md#two-agents-in-one-game) |
| 45 | A report for each agent | Each agent's strength, reliability, and cost in the evaluation report | `feat(core): measure each agent in the evaluation report` | Done. See [beside-you.md](done/beside-you.md#a-report-for-each-agent) |
| 46 | Player names | A name for each person and agent in the lobby and the game, the agent's name on each action and note, and a retry notice for each agent | `feat: name every player` | Done. See [beside-you.md](done/beside-you.md#player-names) |
| 47 | Agent visibility | The core mod's gameplay script, each agent's own tiles, units, and continents, and the stealthy units it finds | `fix(core): give agents beside you their own visible tiles` | Done. See [beside-you.md](done/beside-you.md#agent-visibility) |
| 48 | Your own screen | Your view, camera, and panels kept during the switches, no unit flag of an agent's under your fog, and a shorter pause | `feat(agents): keep your screen while agents end their turns` | Done. See [your-screen.md](done/your-screen.md#your-own-screen) |
| 49 | Requests that wait for an agent | AI requests and your deals, answered by the agent at its switch | `feat: let agents answer waiting requests` | Done. See [diplomacy.md](done/diplomacy.md#requests-that-wait-for-an-agent) |
| 50 | Wars and peace from an agent | The kinds of war, denouncements, and an event for a held request that failed | `feat: let agents choose their kind of war` | Done. See [diplomacy.md](done/diplomacy.md#wars-and-peace-from-an-agent) |
| 51 | Game over for every agent | Game over once every agent player in the game is defeated, and nothing sent to an agent after its own defeat | `fix(core): end the run only when every agent player is defeated` | Done. See [runs.md](done/runs.md#game-over-for-every-agent) |
| 52 | Fog of war check | Each agent's state and choices hold only what its player's own screens would show | `fix(core): hide unmet players from an agent's state` | Done. See [fog-of-war.md](done/fog-of-war.md#fog-of-war-check) |
| 53 | Checkpoint IDs | An ID of its own in every save, which names the agents' memory of that moment | `feat(core): give each save its own checkpoint ID` | Done. See [memory.md](done/memory.md#checkpoint-ids) |
| 54 | Memory snapshots | A copy of the memory for each save, and the right copy back after a load | `feat(core): restore agent memory from the save's checkpoint` | Done. See [memory.md](done/memory.md#memory-snapshots) |
| 55 | Checkpoint ID in metrics | The checkpoint ID on each metrics line, one for each win, and a report that ends at any of them | `feat(core): evaluate a game up to any checkpoint` | Done. See [memory.md](done/memory.md#checkpoint-id-in-metrics) |
| 56 | Log cleanup | The logs of play that no save or win kept, deleted when a new game starts | `feat(core): delete the logs of unsaved play` | Done. See [memory.md](done/memory.md#log-cleanup) |
| 57 | DLL build | Our DLL built in the repo, on Windows, macOS, and Linux, and in CI | `feat(agents): build a DLL of the mod's own` | Done. See [dll.md](done/dll.md#dll-build) |
| 58 | DLL load | Our DLL loaded by the game with no hooks, alone and beside another mod's DLL | `feat(agents): load a DLL of the mod's own` | Done. See [dll.md](done/dll.md#dll-load) |
| 59 | Diplomacy DLL | Hooks in the DLL that always loads, which send an agent's denouncement at once in every game | `feat: send an agent's denouncements at once` | Done. See [dll.md](done/dll.md#diplomacy-dll) |
| 60 | AI requests in the DLL | A second DLL, loaded only when Lua asks, whose hooks turn an AI's request to an agent into a notification, and keep each one | `feat(agents): let a local round go on after an AI's request` | Done. See [dll.md](done/dll.md#ai-requests-in-the-dll) |
| 61 | Deals in the DLL | Hooks that deliver deals between human seats, and a test of peace offers | `feat(agents): deliver deals between human seats in a local game` | Done. See [dll.md](done/dll.md#deals-in-the-dll) |
| 62 | DLL in local games | The local game DLL asked for in each local game, and both DLLs in one game | `feat(agents): load the local game DLL in local games` | Done. See [local-game.md](done/local-game.md#dll-in-local-games) |
| 63 | [Local game](local-game.md) | A local game when hosting fails, its human seats, and a message when it can't run | `feat(agents): start a local game when hosting fails` | |
| 64 | [Deals in a local game](local-game-deals.md) | An agent's deals on the game's own screens, and a notice of its wars | `feat(agents): answer agents' deals in a local game` | |
| 65 | [Long local rounds](local-game-rounds.md) | Late rounds beside two real agents, a World Congress, and other DLL mods | `docs: play long local rounds beside two agents` | |
| 66 | [A second person at the keyboard](second-person.md) | The seat passed from person to person, and 10 turns played by hand in two seats | `feat(agents): pass the seat to the next person` | |
| 67 | [Cover card](cover-card.md) | A card between two people and over each agent's view, in games with several people | `feat(agents): cover the screen between players` | |
| 68 | [Bridge window in the game](in-game-bridge-window.md) | Whether the bridge window's controls could live in a panel in the game | `docs: test bridge controls in the game` | |
| 69 | [Logs command](logs-command.md) | A `logs` command that filters a log file by level, event, and player | `feat(core): filter log files with a logs command` | |
| 70 | [State ordered for the cache](cache-ordered-state.md) | The parts of the state that rarely change first, and the measured saving | `feat(core): order the state for the prompt cache` | |
| 71 | [Phase 4 gate](gate.md) | You play against two agents in a hosted and a local game, each with a reload | `docs: record the phase 4 gate` | |
| 72 | [Close out phase 4](close-out.md) | Update the docs, and release core and the agent players mod | `docs: close phase 4` | |

These steps depend on others:

- Requests for another player, computer slot turns, and computer slot diplomacy need an agent in a computer slot, and run with its way of holding back the native AI.
- The setup screen game mode, the **Agent** option test, and the front-end screen hook need no other step, so they can run beside the computer slot tests. The game hosted by the bridge needs an agent in a computer slot and the **Agent** option test.
- Deals between held-back players and two people in single player need an agent in a computer slot, and run with its way of holding back the native AI. They need no other step, so they can run beside each other.
- The player apart from the view needs two people in single player for its late-game save and stall timing.
- The human seat tests and the hosting tests need the player apart from the view, and host the game the way it found. They need no other step, so they can run in any order.
- The local game tests need the lobby of the mod's own, which found how a local game gets human seats. The notices come after the deals and wars, which found what is missing. The long local game comes after both, because a deal that can't be settled ends the tests.
- The DLL loader test needs no other step. The request hook test needs its DLL, and the DLL compatibility test needs the hooks of both. The long local game comes after all three, because a hook can change how its rounds end.
- Choosing the game mode needs every test before it, and planning the build steps needs the game mode. Every build step after them follows their choices.
- The steps from the tools for a second mod to the player list go in order, because each one needs the one before it.
- The game settings in the lobby need the hosted game. No other step needs them, so they can run beside any later step.
- The turn styles and the saves in the lobby need the **Agent** option, because both depend on which seats are people. The autosaves need the saves in the lobby, and the load in the pause menu needs both. The local game needs that load, and no step before it does.
- The single-player agent needs only the player list. The held requests and the agent orders come after it, because both depend on which seats are agents.
- The held requests need the player list, and the agents' turn ends need the held requests and the turn styles. The agent orders and two agents in one game follow in that order.
- A report for each agent needs two agents in one game, for the player on each model call and a game to check it on. No other step needs it.
- The player names need the lobby and two agents in one game. No step needs them, but they come next so that the feed says who acted in every later game.
- The agent visibility needs only the player list, so it can run beside the steps before it.
- Your own screen needs the agents' turn ends. So do the requests that wait for an agent, and the wars and peace come after them, because an agent answers before its own requests go out.
- Game over for every agent needs the player list. The fog of war check needs two agents in one game and the agent visibility.
- Checkpoint IDs need the autosaves, and the gameplay script of the agent visibility. Memory snapshots follow them. The checkpoint ID in metrics needs checkpoint IDs and two agents in one game.
- The log cleanup needs the checkpoint ID in metrics, for the ID that a win uses. No other step needs it.
- The DLL steps go in order. The DLL build needs only the agent players mod, so they can run beside the steps before them, with the seats set from the tuner.
- The local game needs the DLL in local games and the saves in the lobby. The deals in a local game need it and the wars and peace from an agent. The long local rounds need every step that the hosted game's own rounds need, and the deals in a local game.
- A second person at the keyboard needs the agents' turn ends and the turn styles, and the cover card follows it. The gate's own game has one person.
- The bridge window in the game, the logs command, and the state ordered for the cache need no other step, so they can run beside any step.
- The gate needs every step before it.

## Commits and pull requests

Each task in a step file is one commit, and the task names its subject line. Each commit holds its own tests and passes `npm run lint`, `npm run coverage`, `npm run typecheck`, and `npm run check-docs` by itself. Titles follow [rules/commits.md](../../rules/commits.md).

A commit that changes a design also updates the files in the step's `## Record`. A test step changes only docs, and deletes any test copy of the mod and any probe script before its last commit.
