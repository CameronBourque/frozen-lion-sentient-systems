# Window routes

Serve the setup, the connection, the sign-in, and saved limits over the control API. Part of [phase 3](README.md).

## Tasks

1. **Setup.** Add `GET /setup-options`, which returns `setupOptions`, and `POST /setup` with the whole choice, an API key in API key mode, and `save`. The key goes to the config file and never into a log record. Commit: `feat(core): set up the agent over the control API`.
2. **Connection and sign-in.** Add `POST /connection` and `POST /main-menu`, which call `connect` and `toMainMenu`, and `POST /sign-in`, which calls `signIn`. Commit: `feat(core): choose the connection and sign in over the control API`.
3. **Saved limits.** Accept `save` in the bodies of `POST /limits` and `POST /turns`. Commit: `feat(core): save limits over the control API`.

## Done when

A test sets up an API key model over HTTP with a provider that has no key, switches to MCP and back, and saves a limit, and the config file then holds the key, the model, and the limit with its comments kept.

## Record

- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#control-api): the new routes.
