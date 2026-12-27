# Plan the build steps

Choose how the **Agent** option is built, and rewrite the build steps for the chosen game mode. Part of [phase 4](README.md).

The build steps are written for agents in computer slots. The [chosen game mode](../../design/agents/slot-type.md#game-modes) puts them in human seats.

## Tasks

1. **Agent option.** In [slot-type.md](../../design/agents/slot-type.md), say how the **Agent** option is built and where it is set: the setup screen, a screen of the mod's own, or the bridge window. Say which mod holds it. If it isn't core, change the scope in the later steps' titles.

   Commit: `docs: choose how the Agent option is built`.
2. **Build steps.** Rewrite the build steps for human seats in the [step table](README.md#steps): drop the native AI held back, and add a step that keeps [your own screen](../../design/agents/cover-and-spectator.md#your-own-screen).

   The cover card is now only for games with several people, so change its step and the check in the [gate](gate.md). Add a step for [deals and wars](../../design/agents/deals-and-wars.md) held until your turn ends.

   Add a step that gives agents [up-to-date visibility](../../findings/tuner/agent-reads.md#visibility) while you're the local player, before the [fog of war check](fog-of-war-check.md). It needs the gameplay script planned in [checkpoint-ids.md](checkpoint-ids.md), so say which step adds the script.

   Add a step for the orders of agents in human seats, in place of [actions for the playing player](actions-for-playing-player.md):

   - Let an agent act while you're the local player. That step's guard would refuse it.
   - End your turn again when [an agent's order makes it active](../../findings/tuner/early-turn-end.md#orders-after-the-end), but not when you cancel it yourself.
   - Keep `requestedTurn` in `SentientSystemsCore_ActionsTurn.lua` for each player.
   - Hold an agent's [concerts](../../findings/tuner/agent-reads.md#events) until the switch to that agent.

   Add a step for the [turn style](../../design/agents/slot-type.md#turn-styles) that you pick in the lobby, and one for the [saves and autosaves](../../design/agents/slot-type.md#saves). Add a step that starts [**Local**](../../design/agents/slot-type.md#local) as a hosted game, or as a local game when it can't.

   Add a first step that creates the agent players mod. In it, test that the mod can pass the [player list](../../design/architecture.md#player-list) to core before the first turn event.

   Say how core's action API hands an agent's end turn, deals, and wars to the agent players mod, which makes the switches and holds the deals. The player list doesn't cover that.

   Add a step for the lobby and one for the agents' turn end. In the lobby's step, test [another mod's `MainMenu.lua`](../../findings/lua/front-end/mod-lua.md#questions) beside ours. The turn end has to switch back to you when [an agent is defeated during its switch](../../findings/tuner/human-seats.md#what-we-know-now).

   For the local game, add a step for what [deals-and-wars.md](../../design/agents/deals-and-wars.md#in-a-local-game) asks of the agent players mod there. In it, first test a peace offer through the hook, and a click on the notification of an agent's deal.

   The local game needs the DLL, so add a step that builds it into the agent players mod, and one for each hook. Say where its code lives, and how CI builds and checks it.

   Plan the DLL for both ways in: [through the row](../../findings/dll/chaining.md), and as [a plugin of Civ6DllLoader](../../findings/dll/loader-plugin.md). Say what the agent players mod tells you in each case where [our hooks aren't on](../../findings/dll/status.md).

   Give each step at most two tasks where the work allows it. Commit: `docs: plan the build steps for the chosen game mode`.

## Done when

The step table and the build step files match the chosen game mode.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): how the **Agent** option is built.
- [design/core/mod/lines.md](../../design/core/mod/lines.md): how the core mod decides which players are agent players.
- [design/architecture.md](../../design/architecture.md#core-boundary): what core holds, and the player list.
