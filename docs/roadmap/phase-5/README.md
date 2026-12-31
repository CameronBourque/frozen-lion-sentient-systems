# Phase 5: A setup for each agent

This phase lets each agent play with its own setup: a run mode, provider, model, and effort. You assign the setups to the agents in the bridge window or the console, and change them during the game.

**Gate.** Two agents play one game on different providers, you swap their setups during the game, and the swap survives a reload.

## Starting point

[Phase 4](../phase-4/README.md) plays several agents through one bridge, and names them in the feed. They all play the one [applied setup](../../design/core/bridge-window/control/setup.md#applied-setup), which changes only while no run plays.

Each agent already has its own tools, memory, and turn. The setup form, the sign-ins, and the feed can stay as they are.

It comes before the [release](../phase-6/README.md), because it changes the config file and both front ends.

## Scope

- A throwaway mockup of the window and the console, to settle the layout before the build
- A line for each agent in the window and the console, with its leader, its setup, and whether it plays, waits, is done, or is defeated
- A name that each agent picks on its first turn and keeps for the whole game, in place of its leader's name. An agent that picks none keeps the leader's name
  - The name has at most 32 characters, no formatting codes, and isn't another player's
  - After a load of a save from before the pick, the agent picks again
  - In a hosted game, the game shows the picked name too. A single-player game [shows only the leader's](../../findings/tuner/player-names.md#in-a-single-player-game)
  - The feed shows the leader beside the picked name, so you still see which civ acted
- Named setups in the config file, one of them the default, with a migration from the one `model`
- An assignment of a setup to each agent. An agent with none plays the default, so a game with one agent works as it does in phase 4
- A new assignment during a run, which starts at that agent's next turn. The agent keeps its civ's [memory](../../design/memory.md)
- An edit of a setup reaches every agent that uses it
- Assignments kept for each game. A load of an earlier save keeps the current ones. The bridge has to recognize the game, which can build on phase 4's [checkpoint IDs](../../design/memory.md#checkpoint-ids)
- An agent whose model fails waits for a retry or another setup, while the others play on. Today, [a stopped turn](../../design/agents/turn-loop/stopping.md) stops the run
- The tokens and cost of each agent, at its own model's price
- The turn limit counted in game turns, not in every agent's turns

The personality and the sweat level stay in the lobby, as [phase 7](../phase-7/README.md) plans. A setup says only which model plays and how you pay for it.

Design: [core/bridge-window/](../../design/core/bridge-window/README.md), [core/bridge/settings.md](../../design/core/bridge/settings.md), [core/picker/](../../design/core/picker/README.md), [agents/turn-loop/](../../design/agents/turn-loop/README.md).

## Steps

Not broken down yet. When it is, the scope items become steps, and we remove this list.
