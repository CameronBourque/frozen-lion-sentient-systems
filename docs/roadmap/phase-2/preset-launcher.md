# Preset launcher

Add a script that starts a test preset from the main menu, with a fixed map seed, so test runs need no clicks through the setup screen. The presets are in [testing.md](../../design/testing.md#presets). Part of [phase 2](README.md).

This step uses the calls in [lua/front-end.md](../../findings/lua/front-end.md).

## Tasks

1. **Preset files.** Add `packages/core/bridge/presets/smoke.yaml` and `mvp-gate.yaml` from the presets table, each with a fixed map seed. Check each file with a `zod` schema. Commit: `feat(core): add the test presets`.
2. **Terms screens.** Before the setup, accept the [copyright screen and the 2K legal screen](../../findings/lua/front-end.md#terms-screens) when either one is up, and log each accept. Answer the question on the 2K legal screen on the first boot that shows it. Commit: `feat(core): accept the terms screens before a test preset`.
3. **Game setup.** Add `npm run preset -- <name>`, which runs the [Play Now calls](../../findings/lua/front-end.md#game-setup) in the `MainMenu` state with the preset's values written before the refresh. When the preset has `autosave`, set the `Gameplay` user options `AutoSaveFrequency` and `AutoSaveKeepCount` too.

   The core mod must be on in **Additional Content**. Check that before you start, and log a warning when it is off. Commit: `feat(core): set up a game from a test preset`.
4. **Game start.** Call `Automation.SetAutoStartEnabled(true)`, then `Network.HostGame`, and wait for `GAME_READY`. In game, check that player 0 is human, and that the city-state count and each player's difficulty match the preset. Commit: `feat(core): start a test preset from the main menu`.

## Done when

From the main menu, `npm run preset -- smoke` starts a game that matches the smoke test row in [testing.md](../../design/testing.md#presets), with no click. Two runs give the same map.

## Record

- The preset files and the launcher, in [testing.md](../../design/testing.md#presets).
- The answers to the questions on the terms screens, in [lua/front-end.md](../../findings/lua/front-end.md).
