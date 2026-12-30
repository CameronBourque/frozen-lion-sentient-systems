# Phase 4: agent players mod steps

The done steps of [phase 4](../README.md) that set up the agent players mod.

## Tools for a second mod

Pull request: test: run the Lua tests for a second mod.

It made the mod link and the Lua test loader work for more than one mod.

- **Mod link.** `npm run link-mod` links and removes each mod in a list. When one mod can't be linked, it still links the others and exits 1.
- **Test loader.** `Game.addMod` adds another mod for one test file, so the agents mod's tests need no change in `packages/core/`.
- **Not tested.** The agent players mod itself, because it doesn't exist yet. The tests use a small second mod in `Test/SecondMod/`.

Where the results live:

- The mod link is in [packages/core/mod/README.md](../../../../packages/core/mod/README.md#install-for-testing).
- The test loader is in [rules/testing.md](../../../rules/testing.md#tests-and-coverage).

## Agent players mod

Pull request: feat(agents): add the agent players mod.

It added the mod in `packages/agents/mod/`, and tested what its UI script can share with core's.

- **The mod.** It depends on the core mod, and its UI script prints the mod's version when a game loads. The game listed it, and the script loaded after a new game and after a load.
- **Sharing.** Each mod read the other's values and called its function before the first turn event of a new game, and by the time a load ended. It worked with either script loading first.
- **Old values.** What a mod shares stays until the game program restarts, even after the mod is turned off. So core makes a new shared table on each load, which the [player list](#player-list) step built.
- **Not tested.** Sharing before the first turn event of a load, because no turn event had fired when the load screen closed.

Where the results live:

- What two mods share, and when, is in [findings/lua/contexts.md](../../../findings/lua/contexts.md#what-two-mods-share).
- The rules for the shared table are in [design/architecture/agent-players.md](../../../design/architecture/agent-players.md#player-list).
- The mod's core range is in [design/versioning.md](../../../design/versioning.md#bump-rules).
- Where each mod's Lua tests go is in [rules/testing.md](../../../rules/testing.md#tests-and-coverage).
- How to link and test the mod is in [packages/agents/README.md](../../../../packages/agents/README.md#install-for-testing).

## Lobby

Pull request: feat(agents): add a lobby to the main menu.

It added the **Sentient Systems** entry to the main menu, and the lobby that the entry opens.

- **Menu entry.** It comes after **Multiplayer** and moves like the game's own entries. It returned to its place after a game and an exit.
- **Lobby.** It has six seats, as many as the game's default map size has players. The first is yours, and each other seat is a human or an AI. It opened, changed a seat, and closed after a start of the game and after an exit from a game.
- **Not kept.** The choices stay when the lobby opens again, but not after a game or a restart. The [hosted game](#hosted-game) step reads them.
- **Not tested.** The game's own menu entries other than **Game Options**, with the lobby in place.

Where the results live:

- How the mod adds the entry is in [design/agents/slot-type/agent-option.md](../../../design/agents/slot-type/agent-option.md).
- How the game's own entries are built and move is in [findings/lua/front-end/menu-entry.md](../../../findings/lua/front-end/menu-entry.md#what-we-know-now).
- What the lobby does so far is in [packages/agents/README.md](../../../../packages/agents/README.md).

## Hosted game

Pull request: feat(agents): start a hosted game from the lobby.

It added **Start Game** to the lobby, which starts a private hosted game with the seats you pick.

- **Start.** Two games in a row, with an exit between them, reached turn 1 with one click each and with the tuner open. In the second, the two human seats were human, and the four AI seats were AI.
- **The "joining" screen.** It stays up until the map loads. The step first planned to hide it, but hiding it reset the game to single player in the middle of the launch, and crashed it twice.
- **No connection.** **Start Game** is gray, with a tooltip that says what to do. After a start of Civ VI in offline mode, it stayed gray until a restart online, so a refused host needs no message.
- **Not tested.** A connection that drops while the lobby is open.

Where the results live:

- How **Start Game** works is in [packages/agents/README.md](../../../../packages/agents/README.md#install-for-testing), and the kinds of game are in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md#local).
- Why the "joining" screen stays up is in [findings/lua/front-end/joining-screen.md](../../../findings/lua/front-end/joining-screen.md#what-we-know-now).
- When the game can host is in [findings/lua/front-end/own-lobby.md](../../../findings/lua/front-end/own-lobby.md#what-we-know-now).
- A way to add the menu entry without `Test.lua` is in [tech-debt/main-menu-script.md](../../../tech-debt/main-menu-script.md).

## Agent option

Pull request: feat(agents): add the Agent option to the lobby.

It added **Agent** to each seat of the lobby but yours, and marks that say which seats are agents and which are people.

- **Start.** A hosted game from the lobby had two agents, two people, and two AI players. On turn 1, each agent's and person's seat was human in game and had its own mark. The AI seats had none.
- **Reload.** The seats and marks read the same after a save, an exit to the main menu, and a load with `INTERNET` defaults and `SERVER_TYPE_STEAM`. The tuner made the save and the load.
- **Second game.** A game with other seats, started in the same session after the load, had no marks from the first. The tuner sent its seats to the code behind **Start Game**.
- **Not tested.** The marks in a local game started from the lobby, because the lobby doesn't start one yet.

Where the results live:

- The option and the marks are in [design/agents/slot-type/agent-option.md](../../../design/agents/slot-type/agent-option.md).
- How a mark lasts through a load is in [findings/lua/setup-screen/player-marks.md](../../../findings/lua/setup-screen/player-marks.md#what-we-know-now).

## Player list

Pull request: feat: pick agent players from the lobby's marks.

The agent players mod now tells core which players are agents, so the bridge no longer plays the seats of people in a game from the lobby.

- **You and two agents.** On turn 1 of a hosted game, the bridge got `AGENT_TURN` for both agents and none for you.
- **Load.** After a save, an exit to the main menu, and a load, the list held the same two agents. `SentientSystems_Resync()` printed `AGENT_TURN` for both and none for you. The tuner made the load and the call, with the bridge closed.
- **Two people.** In a hosted game with two people and no agents, the bridge got no `AGENT_TURN`.
- **Single player.** With the agent players mod off, in the same run of Civ VI as the hosted games, the bridge got `AGENT_TURN` for your seat. No list was left from the earlier games.
- **Popups.** In a running game, your popups stayed open until you closed them.
- **Not tested.** A round that ends with two agents. Core refused the second agent's `end_turn`, because it kept one `requestedTurn` for every player. The [held requests](beside-you.md#held-requests) step fixes that.

Where the results live:

- The rules for the list are in [design/architecture/agent-players.md](../../../design/architecture/agent-players.md#player-list).
- How core picks agent players is in [design/core/mod/lines/turns.md](../../../design/core/mod/lines/turns.md#turn-events).
- Whose popups the core mod closes is in [design/core/mod/README.md](../../../design/core/mod/README.md#popups).
- When a change needs a restart or a load is in [packages/core/mod/README.md](../../../../packages/core/mod/README.md#install-for-testing).

## Single-player agent

Pull request: feat(core): name the agent in single player.

In single player, your seat is an agent's only while a run or an MCP client plays it. The bridge tells core with the seat claim, and core no longer takes every human player as an agent player.

The checks ran on Windows on 2026-12-28, in saves of one single-player game with only the core mod on.

- **No agent.** You played five turns by hand with no run. Each popup stayed open until you closed it, a goodbye too, and the bridge got no `AGENT_TURN`.
- **Run.** A run started and played your seat. A load while it went on gave the agent its turn 0.7 s after the game was ready.
- **Stop.** The popups came back after a stop, the tech and civic popups too. A new run in the same turn could still end it.
- **Killed bridge.** With the bridge's process ended during a run, the popups stayed away. They came back once a new bridge connected, with no run.
- **Leader screen.** A leader called before the run started. The agent's first state held the statement, and the agent answered it.
- **MCP client.** Its reads left your popups open. Its first action claimed your seat, and it played a turn with no run. The popups came back after you left the MCP connection.
- **Not tested.** A goodbye or a unit captured message that is already open when the claim is set.

Where the results live:

- The rules for the claim are in [design/architecture/agent-players.md](../../../design/architecture/agent-players.md#seat-claim).
- When a run claims your seat is in [design/core/bridge-window/control/runs.md](../../../design/core/bridge-window/control/runs.md#start-and-stop), and each connect is in [design/core/bridge/connect-and-load.md](../../../design/core/bridge/connect-and-load.md).
- When an MCP client claims it is in [design/core/mcp-server/README.md](../../../design/core/mcp-server/README.md).
- What core does at a claim is in [design/core/mod/README.md](../../../design/core/mod/README.md#popups), and how it picks agent players is in [design/core/mod/lines/turns.md](../../../design/core/mod/lines/turns.md#turn-events).
- The switch for the tech and civic popups is in [findings/actions/plain-popups.md](../../../findings/actions/plain-popups.md#tech-civic-and-boost-popups).

## Game settings in the lobby

Pull request: feat(agents): choose the game settings in the lobby.

The lobby now shows the settings of the game's **Host Game** screen, and a leader and a difficulty for each seat.

- **Start.** Hosted games started with the settings, city-states, wonders, leaders, and difficulties picked in the lobby.
- **Other mods.** A checkbox and a list from a test mod showed in the lobby, and the game started with their values.
- **Seats.** A huge map gave 12 seats. A scenario gave its own 4, with its own leaders.
- **Difficulty.** Only the AIs with a higher difficulty got more units and yields. A person on Settler got the combat bonus, and an agent on Deity got no units.
- **Not built.** Buttons that add and remove seats, and teams.
- **Not tested.** A leader from another mod, a started scenario, and another person who joins a seat with a chosen leader.

Where the results live:

- What the lobby sets is in [design/agents/slot-type/agent-option.md](../../../design/agents/slot-type/agent-option.md#setup).
- How the game's setup scripts work is in [game-setup.md](../../../findings/lua/front-end/game-setup.md), [setup-pickers.md](../../../findings/lua/front-end/setup-pickers.md), and [setup-leaders.md](../../../findings/lua/front-end/setup-leaders.md).
- What a difficulty changes is in [player-difficulty.md](../../../findings/lua/front-end/player-difficulty.md#what-we-know-now).
