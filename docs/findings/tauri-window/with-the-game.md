# Bridge window with the game

Status: confirmed on Windows 10 with Civ VI running. The installed app plays a single-agent game, and starts, stops, pauses, and resumes its runs from the window. The open window takes about 106 MB private on top of the bridge, and the game holds its frame rate.

These checks pass the gate of the [phase 3 bridge GUI](../../roadmap/phase-3/README.md). [window.md](window.md) measures the window without the game.

## Questions

None open.

## What we know now

- **Gate.** The installed app, started from the Start menu with no terminal, plays a single-agent game. It connects to the tuner at the game's main menu, and the setup signs in to ChatGPT and applies `openai gpt-6.2-sol` in Subscription token mode.

  A **Start** before a game loads logs `resync_failed` and waits. After the load, **Start** plays turn 1: the agent founds a city, sets research and production, moves a unit, and ends the turn.

  **Pause** holds the run, and a model reply that arrives during the pause is used after **Resume**. A session turn count of 1 stops the run when turn 1 ends.

  **Stop** in the middle of turn 2 cancels the turn after the unit move in progress. The next **Start** plays turn 2 from the game's state, ends it, and goes on to turn 3.

  Confirmed with core v0.93.0. Source: The log in the app's data folder, 2026-12-19.
- **Memory.** With the window open and a game loaded, the app, its WebView2 processes, and the bridge take 207.3 MB private. The window's WebView2 processes start with `--disable-gpu` and take 100.4 MB of it.

  In the tray, no WebView2 process runs, and the total is 107.1 MB, almost all of it the bridge. After **Quit**, no app, bridge, or WebView2 process of the app remains. Confirmed. Source: [Results](#results).
- **Frame rate.** The game holds 60 fps with the window open, in the tray, and after **Quit**. 60 fps is the game's cap, so a cost that leaves the game above 60 fps doesn't show. Confirmed with the in-game counter. Source: [Results](#results).

## Method

1. Start Civ VI with the tuner on, and start **Sentient Systems** from the Start menu, with no terminal open.
2. Choose **Built-in agent**, set up a model, and load a single-agent game.
3. Press **Start**, **Pause**, **Resume**, and **Stop**, and press **Start** again in the middle of a turn.
4. Read the newest log in `%APPDATA%\dev.sentient-systems.window\logs` for `stopped`, `paused`, `resumed`, and the turn records.

To measure the window with the game running:

1. With a game loaded and the window open for 20 seconds, sum the working set and private bytes of `sentient-systems-app` and every process under it, found by `ParentProcessId`, as [window.md](window.md#method) does.
2. Read the frame rate with the in-game counter.
3. Close the window to the tray, wait 10 seconds, and repeat steps 1 and 2.
4. Click **Quit** in the tray menu, check that no `sentient-systems-` process remains, and read the frame rate again.

## Results

The runs, from the game's log:

| Time, UTC | Step | Result |
| --- | --- | --- |
| 16:33:37 | **Start** on turn 1 | The state was 9,784 bytes |
| 16:33:39 to 16:33:49 | **Pause**, then **Resume** | The model call that ended at 16:33:44 was used after the resume |
| 16:34:02 | Turn count of 1 | The run stopped after turn 1, at 77,419 tokens |
| 16:35:25 | **Stop** on turn 2 | The turn was cancelled after a unit move, at 29,517 tokens |
| 16:35:35 | **Start** | The agent played turn 2 from a state of 11,665 bytes, and went on to turn 3 |

Memory is in MB, from `WorkingSet64` and `PrivateMemorySize64`, with the bridge playing a game. Working sets count shared pages once per process, so their sum overstates the total.

| Case | App | WebView2, all processes | Bridge and `conhost` | Total, private | Frame rate |
| --- | --- | --- | --- | --- | --- |
| Window open | 23.6 working, 5.9 private | 6 processes, 299.6 working, 100.4 private | 111.0 working, 101.0 private | 207.3 | 60 fps |
| Window closed, in the tray | 23.9 working, 5.9 private | No processes | 111.1 working, 101.2 private | 107.1 | 60 fps |
| After **Quit** | No process | No processes | No processes | 0 | 60 fps |

The bridge and its `conhost` took 101 MB private, against 28.1 MB for the stub sidecar and its `conhost` in [window.md](window.md#results).

Date checked: 2026-12-19, core v0.93.0 with Civ VI on Windows 10.
