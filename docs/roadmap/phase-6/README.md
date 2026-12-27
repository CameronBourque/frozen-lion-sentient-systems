# Phase 6: Setup screen, spectating, and release

This phase makes the mods usable by a nontechnical user and ships the first release. It adds setup screen options, spectator mode, the launcher, first-run setup, and self-update.

**Gate.** A nontechnical user installs the mods and the bridge, sets them up, and watches an agent-only game without editing a file.

## Scope

- Personality and sweat level dropdowns per slot, beside the **Agent** option that [phase 4](../phase-4/README.md) adds
- Spectator mode setup option, pacing, and camera, including the camera moves that closed popups still start, such as the jump to a natural wonder and its fly-around, and the timeline, great work gallery, and leader screens, which the core mod closes when a spectator opens them in an agent's game
- Map reveal toggle, rendering only. Test the observer view in question 1 of [state/tile-visibility.md](../../findings/state/tile-visibility.md#questions) first
- Relabel **Difficulty** as **AI Difficulty**
- Launcher shortcut that starts the bridge and the game
- First-run `EnableTuner` setup, with permission
- In-game API key setting
- A stop button and spending limit settings in the game, so a player can [stop an agent](../../design/agents/turn-loop/stopping.md) without leaving the game. Decide whether it is still needed beside the [bridge GUI](../phase-3/README.md)'s stop button.
- Missing-bridge message, and the [updates](../../design/distribution.md#updates) of the installed app and the bare executable
- Sign the installer and the bridge executable, so Microsoft Edge and SmartScreen don't block a first install. See the [unsigned executable risk](../../risks.md)
- Bridge release on GitHub and mod upload to the Workshop
- The [check of the core range](../../design/versioning.md#runtime-checks): a message in the game that names the mod to update when core is outside a feature mod's range
- Core and the agent players mod at `1.0.0` for that release, with the [footer](../../design/versioning.md#bump-rules) that asks for it, and the agent players mod's core range at `core >=1.0 <2`. First check the core API against what the [advisors mod](../phase-7/README.md) needs, because a break after it makes core `2.0.0`

Design: [agents/slot-type.md](../../design/agents/slot-type.md), [agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md), [distribution.md](../../design/distribution.md), [versioning.md](../../design/versioning.md).

## Steps

Not broken down yet. When it is, the scope items become steps, and we remove this list.
