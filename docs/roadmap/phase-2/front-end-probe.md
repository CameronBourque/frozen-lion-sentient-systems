# Front-end probe

Find how the game's front end sets up and starts a game, and whether the core mod can drive it, so the [preset launcher](preset-launcher.md) can be built on known calls. Part of [phase 2](README.md).

This step answers question 1 in [lua/state-list.md](../../findings/lua/state-list.md#questions). The calls that set up and start a game are in [lua/front-end.md](../../findings/lua/front-end.md).

## Tasks

1. **Front-end calls.** Record the calls that set up and start a game from the `MainMenu` state, auto-start, and the terms screens. Commit: `docs: record the front-end calls that start a game`.
2. **Front-end report.** Test whether the core mod can run Lua in the front end. If it can, print `FRONT_END <screen>` when the player moves between the main menu, the setup screen, and a game. This answers question 1. Commit: `feat(core): report the front-end screen`.
3. **Auto-start off.** In the core mod's `Events.LoadScreenClose` handler, call `Automation.SetAutoStartEnabled(false)`, so a launch doesn't leave [auto-start](../../findings/lua/front-end.md#auto-start) on for the player's next load. Commit: `feat(core): turn off auto-start after each load`.

## Done when

Question 1 in [lua/state-list.md](../../findings/lua/state-list.md#questions) is answered, and the core mod turns off auto-start after each load.

## Record

- The answer to question 1, in [lua/state-list.md](../../findings/lua/state-list.md). Remove the answered question.
- The auto-start flag that the core mod clears, in the [load signal](../../design/core/mod/lines.md#load-signal).
