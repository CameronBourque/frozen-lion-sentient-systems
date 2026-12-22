# Phase 4: human seat steps

The done steps of [phase 4](../README.md) that test you and agents as human players of one game.

## Player apart from the view

Pull request: docs: test the player apart from the view.

It found that the human player can move to an agent while the map stays with you, and that a game hosted with `SERVER_TYPE_STEAM` holds several human players with the tuner open.

- **The map stays.** `SetLocalPlayerAndObserver`, then `SetLocalObserverTo(0)`, keep the fog of war and the minimap with player 0. The panels follow the agent, unless each UI state gets an override.
- **What is still wrong with it.** A city banner stretches across the map late in a game, and the notification arrows fail.
- **Late game.** Four scripted runs of turns 96 to 110 didn't stall. Keeping the view cost about 2.5 s more each round than the plain switch.
- **Hosting.** Hotseat, LAN, and Internet games close the tuner. `SERVER_TYPE_STEAM`, which no menu button opens, keeps it open.
- **Agents in human seats.** Most orders act for an agent while you're the local player. After you end your turn, two agents' turns ended in about 0.25 s, with every seat human on the next turn.
- **The plan.** The next steps test agents in human seats, before the game mode is chosen.

Where the results live:

- The switch that keeps the view is in [findings/lua/computer-slots/kept-view.md](../../../findings/lua/computer-slots/kept-view.md), and the override in [own-panels.md](../../../findings/lua/computer-slots/own-panels.md).
- The late-game runs are in [findings/lua/computer-slots/switch-stalls.md](../../../findings/lua/computer-slots/switch-stalls.md#results), and the stall risk is in [risks.md](../../../risks.md).
- The hosting tries are in [findings/tuner/multiplayer.md](../../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans).
- The turn end, the orders, and the deals of an agent in a human seat are in [findings/tuner/human-seats.md](../../../findings/tuner/human-seats.md).
- What the switch means for the cover card is in [design/agents/cover-and-spectator.md](../../../design/agents/cover-and-spectator.md#cover-card).

## Saves in human seats

Pull request: docs: test saves with agents in human seats.

It found that a game with agents in human seats loads with its seats, its marks, and the tuner, from the tuner and from the game's own load screen.

- **The game mode matters.** The seats stay human when the game mode is `INTERNET` before the load. After single-player defaults, each agent became a computer player.
- **After a load.** Three rounds ran with every seat human, from a manual save and from an autosave.
- **The game's menus.** No button in the game loads the save with the tuner open. The load screen does it once the game mode and the server type are set for it.

The results are in [findings/tuner/human-seat-saves.md](../../../findings/tuner/human-seat-saves.md).
