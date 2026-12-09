# Launch flags

Leave the console and `--window` as the only ways to launch the bridge, so no run spends money where nobody can stop it. Part of [phase 3](README.md).

## Tasks

1. **Drop the flags.** Remove `--turns` and `--mcp` from `parseArgs` in `src/load-config.ts`, and the paths in `frontEnd` that use them. Either flag is then an unknown option, which `parseArgs` refuses as it refuses any other. Commit: `feat(core)!: drop --turns and --mcp`.
2. **No terminal.** Without a terminal and without `--window`, the bridge logs that it needs one and exits, unless `--end-turn-only` is set. `--end-turn-only` leaves the help text.

   Only `--end-turn-only` then starts a run at launch, so remove `startAtLaunch` from `frontEnd` in `src/control/front-end.ts`, and have `launch` in `src/control/launch.ts` read `--end-turn-only` itself. Commit: `feat(core): refuse a launch with no terminal`.
3. **Dev runs end with the game.** `--end-turn-only` exits when its run stops: on the config file's turn limit, a [game over](../../design/agents/turn-loop/stopping.md), or the [exit line](../../design/core/mod/lines.md#exit-line). With no turn limit, it plays until the game ends or the player leaves it.

   Commit: `feat(core): stop an end-turn-only run when the player leaves the game`.
4. **Live checks.** Move each finding's `## Method` and each design file from `--turns` and `--mcp` to the config file's turn limit and the MCP connection.

   A live test that plays a model drives the control layer in process, with a turn limit of 1. Commit: `docs: launch live checks without --turns and --mcp`.

## Done when

Tests cover each removed flag as an unknown option, the launch with no terminal, and each way an `--end-turn-only` run ends. A live check with `--end-turn-only` and a config turn limit of 1 plays one turn and exits, and one with no turn limit exits when the player exits to the main menu.

## Record

- [design/core/bridge-window/launch.md](../../design/core/bridge-window/launch.md#without-a-terminal) and [design/core/bridge-window/full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#fallback): the launch with no terminal.
- [design/agents/turn-loop/README.md](../../design/agents/turn-loop/README.md) and [design/agents/turn-loop/stopping.md](../../design/agents/turn-loop/stopping.md): the flags, and how an `--end-turn-only` run ends.
- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md) and [design/distribution.md](../../design/distribution.md): what the bare executable is for.
