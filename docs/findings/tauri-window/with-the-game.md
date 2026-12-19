# Bridge window with the game

Status: confirmed on Windows 10 with Civ VI running. The installed app plays a single-agent game, and starts, stops, pauses, and resumes its runs from the window.

These checks pass the gate of the [phase 3 bridge GUI](../../roadmap/phase-3/README.md). [window.md](window.md) measures the window without the game.

## Questions

1. How much memory and GPU time does the open window take while Civ VI is running, and does the game's frame rate change?

## What we know now

- **Gate.** The installed app, started from the Start menu with no terminal, plays a single-agent game. It connects to the tuner at the game's main menu, and the setup signs in to ChatGPT and applies `openai gpt-6.2-sol` in Subscription token mode.

  A **Start** before a game loads logs `resync_failed` and waits. After the load, **Start** plays turn 1: the agent founds a city, sets research and production, moves a unit, and ends the turn.

  **Pause** holds the run, and a model reply that arrives during the pause is used after **Resume**. A session turn count of 1 stops the run when turn 1 ends.

  **Stop** in the middle of turn 2 cancels the turn after the unit move in progress. The next **Start** plays turn 2 from the game's state, ends it, and goes on to turn 3.

  Confirmed with core v0.93.0. Source: The log in the app's data folder, 2026-12-19.

## Method

1. Start Civ VI with the tuner on, and start **Sentient Systems** from the Start menu, with no terminal open.
2. Choose **Built-in agent**, set up a model, and load a single-agent game.
3. Press **Start**, **Pause**, **Resume**, and **Stop**, and press **Start** again in the middle of a turn.
4. Read the newest log in `%APPDATA%\dev.sentient-systems.window\logs` for `stopped`, `paused`, `resumed`, and the turn records.

## Results

The runs, from the game's log:

| Time, UTC | Step | Result |
| --- | --- | --- |
| 16:33:37 | **Start** on turn 1 | The state was 9,784 bytes |
| 16:33:39 to 16:33:49 | **Pause**, then **Resume** | The model call that ended at 16:33:44 was used after the resume |
| 16:34:02 | Turn count of 1 | The run stopped after turn 1, at 77,419 tokens |
| 16:35:25 | **Stop** on turn 2 | The turn was cancelled after a unit move, at 29,517 tokens |
| 16:35:35 | **Start** | The agent played turn 2 from a state of 11,665 bytes, and went on to turn 3 |

Date checked: 2026-12-19, core v0.93.0 with Civ VI on Windows 10.
