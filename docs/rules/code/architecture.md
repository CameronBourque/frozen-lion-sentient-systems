# Architecture rules

The rules for how the parts fit together, in every package. Each rule links to the design decision that explains it. Part of the [code rules](README.md).

- [A model reads the game and acts in it only through core. A feature mod calls game Lua only for its own screens, game setup, and turn handling](../../design/architecture/README.md#core-boundary).
- [Move code into core only when a second mod needs it](../../design/architecture/README.md#core-boundary).
- [Actions go through the game's own request functions, so the game checks legality](../../design/core/mod/actions/README.md).
- [Agent state comes from the player's visibility data, never from the screen](../../design/core/mod/state.md#decisions).
- [Every failed action returns a reason](../../design/core/mod/actions/README.md#decisions).
- [Each action is a named function that calls one named step per major step](../../design/core/mod/actions/README.md#decisions).
- [Every action tool has a required `reason` field](../../design/agents/narration-and-messaging.md#narrator-panel).
- [The API key never goes into a game setup parameter](../../design/core/bridge/settings.md).
- [A file format change bumps that file's schema version and ships a migration](../../design/versioning.md#bump-rules).
- [A helper that several core mod scripts share lives in the smallest file that every caller loads](../../design/core/mod/README.md#decisions).
- [A schema that several bridge files share lives in `src/schemas.ts`, and a log event's fields in `src/log-events.ts`](../../design/core/bridge/README.md#decisions).
- [The bridge window app's Rust only starts the bridge and handles the window. Game and model logic stay in the bridge's TypeScript](../../design/core/bridge-window/README.md#decisions).
