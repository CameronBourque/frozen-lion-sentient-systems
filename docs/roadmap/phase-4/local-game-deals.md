# Deals in a local game

Check an agent's deals and wars on the game's own screens in a local game. Part of [phase 4](README.md).

A local game now [takes a hosted game's mode](../../findings/tuner/local-game-mode.md), so the screens should treat an agent as they do there. The patches in [local-game-notices.md](../../findings/actions/diplomacy/local-game-notices.md#the-leader-screen) are for a game in single-player mode.

## Tasks

1. **Deal screen.** Click the notification of an agent's deal. Refuse a deal, accept a gift, and accept a peace. Fix what differs from a hosted game. Commit: `docs: test agents' deals in a local game`.

## Done when

In a local game, you accept a gift, refuse a deal, and accept a peace from an agent, each from its notification. Its war on you shows once, with the agent's name.

## Record

- [findings/tuner/local-game-mode.md](../../findings/tuner/local-game-mode.md): what the screens do in this mode.
- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md): anything that differs from a hosted game.
