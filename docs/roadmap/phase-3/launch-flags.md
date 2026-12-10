# Launch flags

Leave the console, `--window`, and a headless `--end-turn-only` run as the only ways to launch the bridge, so no run spends money where nobody can stop it. Part of [phase 3](README.md).

## Tasks

1. **Drop `--turns`.** Remove `--turns` from `parseArgs` in `src/load-config.ts`, with its check, its warning with `--mcp`, and its place in the help text. Remove `turns` from `frontEnd` in `src/control/front-end.ts` and from `ControlContext` in `src/control/runs.ts`.

   `--turns` is then an unknown option, which `parseArgs` refuses as it refuses any other. Commit: `feat(core)!: drop --turns`.
2. **No terminal.** Without a terminal and without `--window`, the bridge logs that it needs one and exits, unless `--end-turn-only` is set. `--end-turn-only` leaves the help text.

   Only `--end-turn-only` then starts a run at launch, so remove `startAtLaunch` from `frontEnd`, and have `launch` in `src/control/launch.ts` read `--end-turn-only` itself.

   No launch applies the saved setup with no terminal, so remove `applySavedSetup` from `src/control/setup-at-launch.ts`. Commit: `feat(core): refuse a launch with no terminal`.
3. **Headless dev runs end with the game.** Without a terminal, an `--end-turn-only` run exits when it stops: on the config file's turn count, a [game over](../../design/agents/turn-loop/stopping.md), or the [exit line](../../design/core/mod/lines.md#exit-line). With no turn count, it plays until the game ends or the player leaves it.

   In a terminal, an `--end-turn-only` run reads keys and stays open after a stop, as any console run does. Commit: `feat(core): stop a headless end-turn-only run when the player leaves the game`.
4. **Live checks.** Move each finding's `## Method` and each design file from `--turns` to the config file's turn count. A check with `--mcp` keeps it until the [console main menu](console-main-menu.md) step.

   Give the ways to start a run for a live check one home in [design/testing.md](../../design/testing.md#bridge-runs), and link each `## Method` that plays turns there. Commit: `docs: launch live checks without --turns`.

## Done when

Tests cover `--turns` as an unknown option, the launch with no terminal, and each way a headless `--end-turn-only` run ends. They also cover a terminal `--end-turn-only` run that stays open after a stop.

A live check with `--end-turn-only`, no terminal, and a config turn count of 1 plays one turn and exits. One with no turn count exits when the player exits to the main menu.

## Record

- [design/core/bridge-window/launch.md](../../design/core/bridge-window/launch.md#without-a-terminal) and [design/core/bridge-window/full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#fallback): the launch with no terminal.
- [design/core/picker/menus.md](../../design/core/picker/menus.md) and [design/core/settings.md](../../design/core/settings.md): no saved setup applied with no terminal.
- [design/agents/turn-loop/README.md](../../design/agents/turn-loop/README.md), [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md), and [design/core/bridge-window/control/limits.md](../../design/core/bridge-window/control/limits.md): no `--turns`, and how a headless `--end-turn-only` run ends.
- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md) and [design/distribution.md](../../design/distribution.md): what the bare executable is for.
