# Phase 3: gate

The finished gate step of [phase 3](../README.md), which checked the released installer and passed the gate with the installed app. The step table's `#` column sets its order.

## Phase 3 gate

Pull request: docs: record the phase 3 gate.

It checked the first core release with the installer, v0.93.0, in Windows Sandbox, and passed the gate on the game machine with the installed app and no terminal.

- **Sandbox.** The released installer installed for the current user with no admin prompt, after Microsoft Edge's download warning and SmartScreen's **Run anyway**. It downloaded the WebView2 runtime, which the Sandbox lacks.

  The window and the console both waited for the tuner, and the uninstall with **Delete the application data** ticked removed the install folder, the data folder, and the shortcuts.
- **Gate.** The installed app set up `openai gpt-6.2-sol` with a ChatGPT sign-in, and played a single-agent game. A stop in the middle of a turn and a new **Start** went on from the game's state, and **Pause** and **Resume** held and continued a run.
- **Memory and frame rate.** With a game loaded, the window, its WebView2, and the bridge took 207.3 MB private with the window open and 107.1 MB in the tray. The game held its 60 fps cap in every state.
- **Tray.** **Open** brought the window back, a second launch started no second bridge, and **Quit** stopped the run and left no process.

Where the results live:

- The Sandbox check is in [findings/tauri-window/installer.md](../../../findings/tauri-window/installer.md#what-we-know-now).
- The gate, the memory and frame rate, and the tray checks are in [findings/tauri-window/with-the-game.md](../../../findings/tauri-window/with-the-game.md).
