# No start at launch

Connect to the game before setup in every front end, and play nothing until the user presses **Start**. Part of [phase 3](README.md).

## Tasks

1. **Connect first.** In `src/main.ts`, connect to the game before the console's setup, as `--window` already does, so the setup runs while the game loads. Commit: `feat(core): connect to the game before setup`.
2. **No start at launch.** Remove `startAtLaunch` from `frontEnd` in `src/control/front-end.ts`. After setup, the console waits with the run idle, and `s` starts it. `--end-turn-only` still starts at once. Commit: `feat(core): wait for Start after setup`.

## Done when

Tests cover the launch with and without `--end-turn-only`. In a running game, the console connects, asks the setup, and waits, and `s` plays the turn in progress.

## Record

- [design/core/bridge-window/runs.md](../../design/core/bridge-window/runs.md): no start at launch.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md): the launch order.
- [design/core/bridge.md](../../design/core/bridge.md): connect before setup.
