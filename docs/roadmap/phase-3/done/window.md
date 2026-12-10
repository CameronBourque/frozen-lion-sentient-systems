# Phase 3: window steps

The finished steps of [phase 3](../README.md) that build the bridge window. The step table's `#` column sets their order.

## Window routes

Pull request: feat(core): set up the agent over the control API.

It served the window's setup over the control API: the setup options, the sign-ins, and the model list as `GET` routes with their input in the query, and the setup, the API key, the connection, the **Main menu**, the sign-in, and saved limits as `POST` routes.

- **Model lists.** The control layer reads each model list and keeps it for 5 minutes, so the picker's menu or the window's form and the setup they apply fetch it once. That fixed the tech debt of one list fetch for each pick.
- **API key.** `setApiKey` holds a typed key in memory, so the provider is ready and its models list. A saved setup writes its own provider's held key to the config file, and no log record holds the key.
- **Sign-in.** `POST /sign-in` replies once the sign-in waits, not once the browser comes back. A refusal comes before the wait, and a sign-in that fails or throws logs `sign_in_failed` with its reason, which the picker no longer warns with.
- **Results.** Every control call that can refuse returns a `ControlResult` with `errors`, and a refused setup also names the field each error is about. A request that throws gets 500, and the bridge keeps serving.

Where the results live:

- The routes and their decisions are in [design/core/bridge-window/control/control-api.md](../../../design/core/bridge-window/control/control-api.md), and the calls and `ControlResult` in [design/core/bridge-window/control/README.md](../../../design/core/bridge-window/control/README.md#calls).
- The model lists, the API key, and the sign-in are in [design/core/bridge-window/control/setup.md](../../../design/core/bridge-window/control/setup.md#model-lists), and a typed key in [design/core/settings.md](../../../design/core/settings.md).
- A test sets up an API key model over HTTP for a provider with no key, switches to MCP and back, and saves a limit. The config file then holds the key, the model, and the limit, with its comments kept. A setup applied without `save` leaves the file as it was.
- Other tests cover each route and its shape errors, the kept lists and their expiry, the held key and a save that fails, and a sign-in that fails, throws, or is refused before it waits.
