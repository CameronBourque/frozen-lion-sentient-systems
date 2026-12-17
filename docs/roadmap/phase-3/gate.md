# Phase 3 gate

Pass the gate with the installed app, and measure the window with the game running. Part of [phase 3](README.md).

## Tasks

1. **Gate.** On the game machine, with the installed app and no terminal open, set up a model, start a single-agent game, start a run, stop it, and resume it. Record each step's result in the finding. Commit: `docs: record the phase 3 gate`.
2. **Memory and frame rate.** With the window open, in the tray, and closed, measure the app's memory as the finding's `## Method` does, and the game's frame rate with the in-game counter. Commit: `docs: measure the bridge window with the game running`.
3. **Tray.** Check that **Open** in the tray menu brings the window back with the current status, that a second launch of the app brings the same window back and starts no second `bridge` process, and that **Quit** stops the run and leaves no `bridge` process. Commit: `docs: record the tray checks`.

A fix that a task needs goes in its own `fix:` pull request first.

## Done when

The gate passes, and [tauri-window.md](../../findings/tauri-window.md) has no open question for Windows.

## Record

- [findings/tauri-window.md](../../findings/tauri-window.md): answer question 1, with the results.
