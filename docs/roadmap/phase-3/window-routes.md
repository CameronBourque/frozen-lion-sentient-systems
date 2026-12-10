# Window routes

Serve the setup, the connection, the sign-in, and saved limits over the control API. Part of [phase 3](README.md).

## Tasks

1. **Model lists.** Add `modelOptions` to the control layer, which keeps each model list for 5 minutes, and have the picker and `applySetup` read through it. Commit: `fix(core): fetch the model list once for each pick`.
2. **Setup.** Add `setupOptions` and `signInOptions` to the control layer. Add `GET /setup-options`, which returns `setupOptions`, and `GET /sign-in-options` and `GET /models`, each with the run mode and the provider, which return `signInOptions` and `modelOptions`.

   Add `POST /setup` with the whole choice and `save`. Commit: `feat(core): set up the agent over the control API`.
3. **API key.** Add `setApiKey(provider, key)` to the control layer, in place of `saveApiKey`, and `POST /api-key`, which calls it.

   The bridge holds the key in memory, so the provider is ready and its models list, and drops the kept model lists. `applySetup` with `save` writes the key to the config file. The key never goes into a log record. Commit: `feat(core): hold an API key before the setup is saved`.
4. **Connection and sign-in.** Add `POST /connection` and `POST /main-menu`, which call `connect` and `toMainMenu`, and `POST /sign-in`, which calls `signIn`. Commit: `feat(core): choose the connection and sign in over the control API`.
5. **Saved limits.** Accept `save` in the body of `POST /limits`, which also sets the turn count. Commit: `feat(core): save limits over the control API`.

## Done when

A test sets up an API key model over HTTP with a provider that has no key. `GET /models` refuses until `POST /api-key`, and lists the models after it. The test then switches to MCP and back and saves a limit. The config file then holds the key, the model, and the limit with its comments kept.

A setup applied without `save` leaves no key in the config file.

## Record

- [design/core/bridge-window/control/control-api.md](../../design/core/bridge-window/control/control-api.md): the new routes, and `setApiKey` in place of `saveApiKey`.
- [design/core/bridge-window/control/setup.md](../../design/core/bridge-window/control/setup.md#model-lists): the model lists.
