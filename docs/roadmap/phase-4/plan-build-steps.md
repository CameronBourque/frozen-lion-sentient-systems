# Plan the build steps

Choose how the **Agent** option is built, and rewrite the build steps for the chosen game mode. Part of [phase 4](README.md).

The build steps are written for agents in computer slots. The game mode comes from [choose-game-mode.md](choose-game-mode.md).

## Tasks

1. **Agent option.** In [slot-type.md](../../design/agents/slot-type.md), say how the **Agent** option is built and where it is set: the setup screen, a screen of the mod's own, or the bridge window. Say which mod holds it. If it isn't core, change the scope in the later steps' titles.

   Commit: `docs: choose how the Agent option is built`.
2. **Build steps.** If agents play human seats, rewrite the build steps in the [step table](README.md#steps): drop the native AI held back, and add a step that keeps [your own screen](../../design/agents/cover-and-spectator.md#your-own-screen).

   The cover card is now only for games with several people, so change its step and the check in the [gate](gate.md). Add a step for [deals and wars](../../design/agents/deals-and-wars.md) held until your turn ends.

   Add a step that gives agents [up-to-date visibility](../../findings/tuner/agent-reads.md#visibility) while you're the local player, before the [fog of war check](fog-of-war-check.md). It needs the gameplay script planned in [checkpoint-ids.md](checkpoint-ids.md), so say which step adds the script.

   Add a step for the orders of agents in human seats, in place of [actions for the playing player](actions-for-playing-player.md):

   - Let an agent act while you're the local player. That step's guard would refuse it.
   - End your turn again when [an agent's order makes it active](../../findings/tuner/early-turn-end.md#orders-after-the-end), but not when you cancel it yourself.
   - Keep `requestedTurn` in `SentientSystemsCore_ActionsTurn.lua` for each player.
   - Hold an agent's [concerts](../../findings/tuner/agent-reads.md#events) until the switch to that agent.

   Add a step for the lobby and one for the agents' turn end. The turn end has to switch back to you when [an agent is defeated during its switch](../../findings/tuner/human-seats.md#what-we-know-now).

   If the choice is a local game, add two more steps. One [writes a deal or a peace on its receiver's turn](../../findings/actions/diplomacy/local-game-deals.md#a-deal-written-on-the-receivers-turn). The other closes [an AI's request to an agent](../../findings/actions/diplomacy/local-game-wars.md#ai-requests-while-the-ais-play) that stops the round.

   If the chosen game mode needs the DLL, add a step that builds it into the core mod, and one for each hook. Say where its code lives, how CI builds and checks it, and how the core mod tells you that it didn't load.

   Give each step at most two tasks where the work allows it. Commit: `docs: plan the build steps for the chosen game mode`.

## Done when

The step table and the build step files match the chosen game mode.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md): how the **Agent** option is built.
- [design/core/mod/lines.md](../../design/core/mod/lines.md): how the core mod decides which players are agent players.
