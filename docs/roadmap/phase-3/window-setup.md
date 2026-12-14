# Window setup

Set up the agent in the window with one form that you fill in and save at once. Part of [phase 3](README.md).

## Tasks

1. **Form.** **Set up** and **Edit** turn on by the setup action, and open a form from `GET /setup-options` in the feed's place, with **Save** and **Cancel**. The run mode radio buttons change which fields show.

   The model and effort fields stay off, with the provider's reason, until the provider is ready. Then the form fills them from `GET /models`, and the effort field from the chosen model.

   Each field is required, so **Save** stays off until each one is filled. A price shows only in API key mode. **Save** calls `POST /setup`. Commit: `feat(core): set up the agent in the bridge window`.
2. **API key.** In API key mode, the form shows the provider's key from `GET /api-key`, masked, with an eye button that shows it. A changed key goes to `POST /api-key` when the focus leaves, and the form then lists the models.

   The status says whether the applied model has a price, and the **Limits** frame and the console's **Limits** menu show the cost limits only when it does. The form holds no limits, since the frame sets them. Commit: `feat(core): enter an API key in the setup form`.
3. **Sign-in.** In a mode that signs in through the browser, the form shows the provider's sign-in button, with the **Keep me signed in on this computer** checkbox from `GET /sign-in`.

   The button calls `POST /sign-in`, and the form shows that it waits for the browser. Once the sign-in ends, the form lists the models.

   The status carries the sign-in's result, so the form shows why one failed. The Agent SDK mode's plan login waits for its flag, as the [tech debt](../../tech-debt/window-plan-login.md) says. Commit: `feat(core): sign in from the bridge window's setup form`.
4. **Saved setup at launch.** Remove `--saved-setup`, which debug builds of the app pass in place of the form, with its warnings and its tests. Every window launch applies the config file's [saved setup](../../design/core/bridge-window/launch.md#saved-setup) at the first choice of the built-in agent, and applies nothing with none saved.

   With no setup applied, the form starts on the saved one from `GET /saved-setup`, so a saved setup the launch couldn't apply is fixed there. Commit: `feat(core): apply the saved setup when the window launches`.

## Done when

With no model saved and no API key, the window sets up an API key model, and the config file then holds the key and the model. With a ChatGPT plan, the window signs in and plays a turn.

With no setup saved, a switch from MCP to the built-in agent leaves **Start** off until the form saves a setup.

## Record

- [design/core/bridge-window/control/setup.md](../../design/core/bridge-window/control/setup.md): the form, its fields in each run mode, and the sign-in.
