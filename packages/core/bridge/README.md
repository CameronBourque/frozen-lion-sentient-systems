# Bridge

The external TypeScript program. It connects to the game over FireTuner, runs the agent loop through an MCP server, calls the model, and stores agent memory. It ships as a single executable.

Design: [docs/design/core/bridge/README.md](../../../docs/design/core/bridge/README.md). Protocol findings: [docs/findings/tuner/protocol.md](../../../docs/findings/tuner/protocol.md) and [docs/findings/tuner/commands.md](../../../docs/findings/tuner/commands.md).

## Layout

| Folder | Holds |
| --- | --- |
| `src/` | The code that ships in the executable |
| `test/` | Tests for `src/`, in the same folder structure. `test/tuner/fake-game.ts` is a stand-in for the game's tuner socket |
| `scripts/` | Dev tools for the bridge. They don't ship, and coverage doesn't count them |

## Scripts

Run each script from the repo root with `npm run <script> --workspace packages/core/bridge`, or from this folder with `npm run <script>`. The repo root has `lint`, `test`, and `coverage`, which cover every package.

- **`dev`.** Runs `src/main.ts` with `tsx`, with the config file `tmp/sentient-systems.yaml` at the repo root. Git ignores `tmp/`, so the API keys there stay out of commits. The first run writes an example there and exits.

  It connects to the game's tuner, retries until the game is running, logs the core mod's version and any active turn on each connect, and logs each line that the core mod prints. It runs until you press Ctrl+C.
- **`typecheck`.** Type-checks `src/`, `test/`, and `scripts/` with `tsc`. It emits no files.
- **`build:exe`.** Builds the executable in `dist/`, named for its system, with esbuild and Node SEA. The release workflow runs it. See `scripts/build-exe.mjs`, and `scripts/executable.mjs` for the name.
- **`smoke:exe`.** Runs the built executable in a temporary folder with no config file and `--window`, as a first install of the app does. It must write the template, print its `READY` line, and quit when its input closes.

  The release workflow runs it after `build:exe`, and the CI `app` job after `npm run app:prepare`, which builds the executable. See `scripts/smoke-exe.mjs`.
- **`state`.** Prints the local player's [state](../../../docs/design/core/mod/state.md), then their choices, then their tech and civic trees, from the running game as JSON, the way the agent will see them, each with its size in bytes. An argument such as `npm run state -- 1` reads another player's.

  The repo root has `npm run state` too. It needs a loaded game, and it exits with code 1 if any of them can't be read, with the reason. The sizes and messages go to stderr, so `npm run state --silent > state.json` saves only the JSON documents.
