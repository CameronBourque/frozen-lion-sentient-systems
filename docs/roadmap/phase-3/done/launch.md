# Phase 3: launch steps

The finished steps of [phase 3](../README.md) that set how the bridge launches. The step table's `#` column sets their order.

## Launch flags

Pull request: feat(core)!: drop --turns and runs with no terminal.

It left the console, `--window`, and a headless `--end-turn-only` run as the only ways to launch the bridge, so no run spends money where nobody can stop it. `--turns` is gone, and the config file's `turnsPerSession` sets the turn count. `--mcp` stays until the [console main menu](../console-main-menu.md) chooses MCP.

- **Launch.** Without a terminal and without `--window`, `frontEnd` refuses, and the bridge logs `no_terminal` and exits with code 1, unless `--end-turn-only` is set. The help text leaves out `--end-turn-only`.

  `launch` starts a run at launch only with `--end-turn-only`, so `startAtLaunch` is gone. The launch is in [design/core/bridge-window/launch.md](../../../design/core/bridge-window/launch.md).
- **Setup.** No launch applies the saved model with no terminal, so `applySavedSetup` is gone, and the picker runs only in a terminal, as [design/core/picker/menus.md](../../../design/core/picker/menus.md) says. `npm run ask` still calls the saved model without a terminal.
- **Exit line.** A headless `--end-turn-only` run stops on the turn count, a game over, or the exit line, and the bridge exits. In a terminal, the exit line only cancels the turns. Both are in [design/agents/turn-loop/stopping.md](../../../design/agents/turn-loop/stopping.md).
- **Log order.** `readLine` takes `chooseLogFile`, which runs before a line is logged, and `onEvent`, which runs after, so the log names a line before what the bridge did about it. This is in [design/core/bridge/logs.md](../../../design/core/bridge/logs.md).
- **Live checks.** The ways to start a run for a live check are in [design/testing.md](../../../design/testing.md#bridge-runs), and each finding's `## Method` that plays turns links there.
- Tests cover `--turns` as an unknown option, the refusal with no flag and with `--mcp`, and a terminal `--end-turn-only` launch that matches the console's. They also cover the headless launch order, each way a headless run ends, and the order of the handlers in `readLine`.
- On 2026-12-10, in a running game, a launch with no terminal and no flag logged "The bridge has no terminal, so nobody could stop a run" and exited with code 1.
- On the same day, with `--end-turn-only`, no terminal, and a turn count of 1, the agent ended turn 1, and the run stopped on "The session played its turn count of 1" with exit code 0.
- With no turn count, turns 2 to 6 played, and an exit to the main menu stopped the run on "The player exited to the main menu" with exit code 0.
