# Phase 4: You and several agents

This phase adds games with a human and several agents, the **Agent** option on the setup screen, the cover card, and memory snapshots that survive reloads.

**Gate.** You play a game against two agents, with at least one reload to an earlier save.

## Starting point

One agent plays the human slot of a single-player game, and the core mod picks the human players as agent players. The game closes the tuner in hotseat, so hotseat can't hold you and an agent. See [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#hotseat).

The steps first test an agent in a computer slot and the ways a game of the mod's own could start. Then they choose the game mode, and build it.

Design: [agents/slot-type.md](../../design/agents/slot-type.md), [agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md), [memory.md](../../design/memory.md#checkpoint-ids), [agents/prompt.md](../../design/agents/prompt.md#across-turns), [core/bridge/logs.md](../../design/core/bridge/logs.md).

## Steps

The `#` column sets the order, and a step's file has no number. A step is one pull request, and its tasks are its commits.

| # | Step | Covers | Pull request title | Status |
| --- | --- | --- | --- | --- |
| 1 | [Saved game property](saved-game-property.md) | Whether a game property survives a save and reload, for checkpoint IDs | `docs: test game properties in saves` | |
| 2 | [Agent in a computer slot](computer-slot-agent.md) | Holding back the native AI for one civ, and marking one player as an agent | `docs: test an agent in a computer slot` | |
| 3 | [Requests for another player](requests-for-another-player.md) | Which requests act for a player who isn't the local player | `docs: test requests for another player` | |
| 4 | [Computer slot turns](computer-slot-turns.md) | When a computer player's turn starts, and whether it can wait for an agent | `docs: test when a computer slot agent plays` | |
| 5 | [Computer slot diplomacy](computer-slot-diplomacy.md) | What an AI sends a computer player in place of a leader screen | `docs: test diplomacy with a computer slot` | |
| 6 | [Setup screen game mode](setup-screen-game-mode.md) | Whether a mod adds a game mode to the setup screen with data alone | `docs: test a game mode on the setup screen` | |
| 7 | [Agent option test](agent-option-test.md) | Whether a mod adds an **Agent** choice to each slot, and the mark saves with the game | `docs: test an Agent option on the setup screen` | |
| 8 | [Front-end screen hook](front-end-screen-hook.md) | Whether a replaced front-end screen loads a mod's Lua | `docs: test a front-end screen hook` | |
| 9 | [Game hosted by the bridge](bridge-hosted-game.md) | The bridge sets up marked slots and hosts a game, with no setup screen | `docs: test a game hosted by the bridge` | |
| 10 | [Bridge window in the game](in-game-bridge-window.md) | Whether the bridge window's controls could live in a panel in the game | `docs: test bridge controls in the game` | |
| 11 | [Choose the game mode](choose-game-mode.md) | The game mode, how the **Agent** option is built, and the risks | `docs: choose the game mode for you and several agents` | |
| 12 | [Logs command](logs-command.md) | A `logs` command that filters a log file by level, event, and player | `feat(core): filter log files with a logs command` | |
| 13 | [Game over for every agent](game-over-for-every-agent.md) | Game over once every agent player in the game is defeated | `fix(core): end the run only when every agent player is defeated` | |
| 14 | [State ordered for the cache](cache-ordered-state.md) | The parts of the state that rarely change first, and the measured saving | `feat(core): order the state for the prompt cache` | |
| 15 | [Checkpoint IDs](checkpoint-ids.md) | The core mod's gameplay script, a new ID after each agent turn, and the ID sent to the bridge | `feat(core): write a checkpoint ID after each agent turn` | |
| 16 | [Memory snapshots](memory-snapshots.md) | A snapshot for each checkpoint ID, a restore on load, and no stale memory rule | `feat(core): restore agent memory from the save's checkpoint` | |
| 17 | [Checkpoint ID in metrics](checkpoint-in-metrics.md) | The checkpoint ID on each metrics line | `feat(core): add the checkpoint ID to the metrics line` | |
| 18 | [Agent option](agent-option.md) | The **Agent** option in each slot, and the mark saved with the game | `feat(core): add the Agent option to the setup screen` | |
| 19 | [Agent players from the mark](agent-players-from-mark.md) | The core mod picks agent players from the mark, not the human players | `feat(core): pick agent players from the Agent option` | |
| 20 | [Native AI held back](native-ai-held-back.md) | No native AI for an agent player in a computer slot | `feat(core): hold back the native AI for agent players` | |
| 21 | [Actions for any player](actions-for-any-player.md) | Requests that act for an agent player who isn't the local player | `feat(core): act for agent players in computer slots` | |
| 22 | [Agent turns in a computer slot](agent-turns-in-computer-slot.md) | The agent plays a computer slot's turn before the turn ends | `feat(core): play agent turns in computer slots` | |
| 23 | [Diplomacy by slot](diplomacy-by-slot.md) | What an agent gets from an AI, the same in a computer slot and a human slot | `feat(core): give agents what the native AI gets in diplomacy` | |
| 24 | [Cover card](cover-card.md) | A card over the map during agent turns while a human plays | `feat(core): cover the map during agent turns` | |
| 25 | [Fog of war check](fog-of-war-check.md) | Each agent's state holds only what its player can see | `docs: check that agents see only their own fog of war` | |
| 26 | [Phase 4 gate](gate.md) | You play against two agents, with a reload to an earlier save | `docs: record the phase 4 gate` | |
| 27 | [Close out phase 4](close-out.md) | Update the docs, and release core | `docs: close phase 4` | |

These steps depend on others:

- Requests for another player, computer slot turns, and computer slot diplomacy need an agent in a computer slot.
- The setup screen game mode, the **Agent** option test, and the front-end screen hook need no other step, so they can run beside the computer slot tests. The game hosted by the bridge and the bridge window in the game need an agent in a computer slot.
- Choosing the game mode needs every test before it but the saved game property.
- The logs command, game over for every agent, and the state ordered for the cache need no other step, so they can run beside the tests.
- Checkpoint IDs need the saved game property. Memory snapshots and the checkpoint ID in metrics follow them.
- The **Agent** option needs the chosen game mode, and agent players from the mark follow it.
- The native AI held back and actions for any player need agent players from the mark. Agent turns in a computer slot need both, and diplomacy by slot needs agent players from the mark.
- The cover card needs agent turns in a computer slot. The fog of war check needs actions for any player and agent turns in a computer slot.
- The gate needs every step before it.

## Commits and pull requests

Each task in a step file is one commit, and the task names its subject line. Each commit holds its own tests and passes `npm run lint`, `npm run coverage`, `npm run typecheck`, and `npm run check-docs` by itself. Titles follow [rules/commits.md](../../rules/commits.md).

A commit that changes a design also updates the files in the step's `## Record`. A test step changes only docs, and deletes any test copy of the mod and any probe script before its last commit.
