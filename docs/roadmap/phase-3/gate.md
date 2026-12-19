# Phase 3 gate

Check the released installer, pass the gate with the installed app, and measure the window with the game running. Part of [phase 3](README.md).

## Tasks

1. **Sandbox.** In Windows Sandbox, download the installer from the first core release with it, and run it. Check that it installs with no admin prompt and adds **Sentient Systems** and **Sentient Systems console** to the Start menu, and note what SmartScreen shows.

   Start each one. Since the Sandbox has no game, both must show that they wait for the tuner, and write their files in the [data folder](../../glossary/core.md).

   Uninstall from **Settings > Apps** with **Delete the application data** ticked, and check that the install folder, both shortcuts, and the data folder are gone.

   Commit: `docs: check the released installer`.
2. **Gate.** On the game machine, with the installed app and no terminal open, set up a model, start a single-agent game, start a run, stop it, and resume it. Record each step's result in the finding. Commit: `docs: record the phase 3 gate`.
3. **Memory and frame rate.** With the window open, in the tray, and closed, measure the app's memory as the finding's `## Method` does, and the game's frame rate with the in-game counter. Commit: `docs: measure the bridge window with the game running`.
4. **Tray.** Check that **Open** in the tray menu brings the window back with the current status, that a second launch of the app brings the same window back and starts no second `bridge` process, and that **Quit** stops the run and leaves no `bridge` process. Commit: `docs: record the tray checks`.

A fix that a task needs goes in its own `fix:` pull request first.

## Done when

The released installer installs, runs, and uninstalls in Windows Sandbox, the gate passes, and [findings/tauri-window/](../../findings/tauri-window/README.md) has no open question for Windows.

## Record

- [findings/tauri-window/installer.md](../../findings/tauri-window/installer.md): add the Sandbox check, with SmartScreen's behavior.
- [findings/tauri-window/with-the-game.md](../../findings/tauri-window/with-the-game.md): record the gate, and answer question 1, with the results.
