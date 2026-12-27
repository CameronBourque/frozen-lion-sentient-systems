# Settings

The bridge's config file: where it lives, what it holds, and what happens when it is missing or wrong. Part of the [bridge](README.md).

The bridge reads its settings from `sentient-systems.yaml`, next to the executable. `--config <path>` reads another file.

The installed [bridge window](../bridge-window/README.md#parts) passes the file in its data folder, and `npm run dev` passes `tmp/sentient-systems.yaml` at the repo root. `--window` starts the bridge for the [bridge window](../bridge-window/control/control-api/README.md).

`--plain` prints the console as lines in place of the [full screen](../bridge-window/console/README.md#fallback).

Git ignores `tmp/`. `src/config.ts` holds the `zod` schema, and `src/load-config.ts` finds and reads the file. The file holds settings for the whole bridge:

- `schemaVersion`, which [versioning.md](../../versioning.md#bump-rules) requires,
- `logLevel`, one of the [log levels](logs.md), with `decisions` as the default,
- `providers`, an API key for each provider: `anthropic`, `openai`, `google`, or `xai`, such as `anthropic: { apiKey: "..." }`. A blank key comes from `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_API_KEY`, or `XAI_API_KEY` when it is set, and the bridge logs which keys came from there.

  A key typed in the bridge window is held in memory the same way, and goes to the file once a setup with its provider is [saved](../bridge-window/control/setup.md#api-key).
- `model`, the model the agents use: `mode`, `provider`, `id`, `effort`, and `price`. `mode` is the [run mode](../run-modes/README.md) the model was picked in, `api-key` by default. The rest are blank until you pick them. `effort` is one of the AI SDK's reasoning levels, and blank leaves the provider's default.

  `price` has `input`, `output`, `cacheRead`, and `cacheWrite`, in US dollars per million tokens. The cache prices are for input read from or written to the provider's prompt cache. The picker fills it from OpenRouter's public model list, and you can change it. See [picker/model-facts.md](../picker/model-facts.md).

  Each price is `-1` until it is set, which is no price, and a cache price of `-1` uses the input price. A blank string, which older files hold, reads as `-1`, and the next model save writes `-1`,
- `keepPlanSignIn`, whether the bridge keeps a plan's sign-in on this computer: `true`, `false`, or blank until the bridge asks. Only `true` saves the plan's tokens, as [run-modes/subscription-token.md](../run-modes/subscription-token.md) describes. A quoted `true` or `false` is an error,
- `connection`, the last [connection](../bridge-window/control/session.md#connection) chosen: `agent`, `mcp`, or blank until one is chosen. Each choice saves it, and a return to the **Main menu** keeps it,
- `mcpPort`, where the bridge serves the [MCP server](../mcp-server/transports.md) while the connection is MCP, with `4320` as the default. The game listens on 4318 and 4319 ([protocol.md](../../../findings/tuner/protocol.md)), so the default is the next port,
- `journalEntries`, how many of an agent's newest journal entries each turn's [prompt](../../agents/prompt.md#public-calls) holds, with `10` as the default,
- `limits`, the [turn limits](../../agents/turn-loop/failure-handling.md): `retriesPerAction`, `actionsPerTurn`, and `turnMinutes`, with `3`, `250`, and `15` as the defaults.

  `limits` also holds `turnsPerSession`, the [turn count](../../agents/turn-loop/stopping.md): how many turns the agents play in a session before the run stops. It is a whole number, `-1` by default, which is no limit.

  `limits` also holds the [spending limits](../../agents/turn-loop/stopping.md): `tokensPerTurn` and `tokensPerSession`, a whole number of input and output tokens, and `costPerTurn` and `costPerSession`, in US dollars. Each is `-1` by default, which is no limit. The session limits count over the bridge's [session](../bridge-window/control/limits.md#session-count).

  Any other limit must be above 0, and a quoted number is an error. A cost limit needs `model.price`.

  As a guide, the [smoke test run](../../../findings/agent-runs/smoke-test.md#play) spent about 200,000 tokens per turn before turn 48 and about 550,000 after, on a small map with one AI.

  A 100-turn game like it needs a `tokensPerSession` of about 40,000,000, and its costliest turn spent about 1,300,000, so a `tokensPerTurn` below that can force turns.

The schema rejects unknown fields, so a misspelled field is an error instead of a silent default. A bad file exits with one error per field, such as `logLevel: Invalid option`.

If the file is missing, the bridge writes a commented example there, loads it, and warns with its path, in the console and the window alike. The setup fills it in, so a first install needs no edit.

When the example can't be written, the bridge runs on it from memory, and warns that it saves no setting.

`migrateConfig` in `src/config.ts` moves an older file to the current `schemaVersion` before it is parsed, one version at a time, and keeps its comments. Version 1 named the session limits `tokensPerRun` and `costPerRun`, and version 2 renames them.

The bridge writes a migrated file back. When it can't, it warns and migrates the file again at each start.

A plan's sign-in lives apart from the config file, in `auth/` in the config file's folder. `auth/openai.json` holds the ChatGPT plan's host ID, issued client ID, and kept tokens, with its own `schemaVersion`, as [run-modes/subscription-token.md](../run-modes/subscription-token.md) describes.

Never share `auth/`: anyone with a copy can use the plan until the tokens run out. Deleting the file signs the bridge out.

If the saved run mode is API key and no provider has a key, the bridge warns and keeps running. The warning names the setup, which takes a key, and the file.

Agent slots, personalities, and sweat levels aren't in the file, because they come from the [lobby](../../agents/slot-type.md#agent-option) and save with the game. The key never goes into a game setup parameter, because saves and multiplayer games share those.

## Settings store

`settingsStore` in `src/settings.ts` holds the config in memory as `config`, and the file it came from as `path`. `startConfig` returns it as `settings`, and the bridge reads both from there.

`startConfig` takes the function the store warns with, which logs `setting_warning`. Its `config` is the object the rest of the bridge reads, and the store changes it in place, so every holder reads the new value.

`set(key, change)` merges `change` into one top-level setting in memory, such as `limits` or `providers`, and checks the whole config against the schema. A bad value returns an error for each field, such as `limits.turnsPerSession: ...`, and changes nothing.

`save(key, change)` sets the value, then writes only the fields in `change` to the file, one at a time, so the comments stay. A save that can't write warns, with the setting's name and the file, and keeps the value for the session.

Every saved setting goes through `save`: the connection, `keepPlanSignIn`, the model, an API key, and the limits. A new saved setting is a field in the schema and one `save` call.

## Decisions

| Decision | Reason |
| --- | --- |
| The config file is YAML next to the executable, with `--config` to read another path | Users edit it by hand, and YAML allows comments on each field. Next to the bare executable, users find it. `--config` gives the installed app a folder its updates keep, and keeps a developer's keys in `tmp/` |
| The `yaml` package parses the config file | It ships its own types and keeps comments when it rewrites a file, which the in-game key box needs. `js-yaml` drops comments when it writes |
| The config file holds only settings for the whole bridge | Agent slots, personalities, and sweat levels belong to a game, so they save with it. A player ID in the config would point at the wrong player after loading another save |
| One API key per provider in `providers` | An agent and its subagents can each use a model from a different provider |
| `keepPlanSignIn` has a blank value apart from `false` | Blank tells the bridge to ask. A default of `false` would keep the user's tokens in memory only, with no question |
| `connection` has a blank value, and the **Main menu** leaves it as it is | Blank says no connection was ever chosen. The **Main menu** is a way to switch, so going back to it says nothing about who should play next |
| An unset price or spending limit is `-1`, not a blank string | A user who quotes a number gets an error that says to drop the quotes. A blank string would make a quoted number look valid |
| A blank price from an older file reads as `-1`, with no schema version bump | Files saved before the change keep loading with no migration, and the picker's next save writes `-1` |
| A migrated config file is written back | A later save, such as the picker's model, writes the current keys, and a file left at the old version would then hold old and new names together. A file that can't be written still loads, so a read-only file costs only a warning |
| A blank key comes from an environment variable, and a key in the file wins | A key in the environment stays out of the file, which users may share or show. A key in the file is the one the user chose for the bridge |
| A missing config file gets an example that loads, and an empty key only warns | The example shows every field, and is a config with empty keys, which the bridge runs on. Both front ends take a key in the setup, so an exit would only send the user to a file. MCP needs no key |
| One store owns the config in memory and writes the file, keyed by top-level setting | A new saved setting is a schema field and one `save` call, and memory and file can't drift apart |
| The example file's comments are written by hand, not from the schema | No saved setting needs them, and the comments group settings and give advice that a schema's `describe` text doesn't hold |
| `save` writes only the fields it is given | An API key from the environment, which is in memory, never reaches the file. Fields left out keep their comments and values |
| The store logs a failed save, as one `setting_warning` | Each caller saves with one line and no error handling, and every setting fails the same way |
| A save that can't write keeps the value for the session | The user's choice holds until the bridge exits, and the warning says it won't hold after |
| An example that can't be written loads from memory | A folder the user can't write to still starts the bridge, which says why each save fails, so a first install never stops at a crash |
