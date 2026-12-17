# Tech debt

Known debt in the code and docs, with the proposed fix for each. Each file follows [rules/docs.md](../rules/docs.md#tech-debt). A debt doesn't block a roadmap step unless the step says so.

Add each new debt as a file, and list it in a table of File and Debt, in the order to work on them. A later debt can depend on an earlier one, as its file says.

| File | Debt |
| --- | --- |
| [tuner-send-failure.md](tuner-send-failure.md) | A tuner command sent while the socket is closed stays waiting, so every command after the next connect times out |
| [defeated-agents-check.md](defeated-agents-check.md) | A run that ends as game over once every agent it has played is defeated, while an agent it hasn't played yet lives |
| [comments-to-docs.md](comments-to-docs.md) | Code comments that explain the design, moved to the design docs, with the docs cut to concepts and entry functions |
| [session-store.md](session-store.md) | The run's status kept in loose variables in `createControl`, and sent by hand after each change |
| [settings-store.md](settings-store.md) | A save function for each saved setting, and a line in the caller that updates the config in memory |
| [control-commands.md](control-commands.md) | Each control command written in five places: the control layer, the action rules, the routes, the page, and the console |
| [front-end-views.md](front-end-views.md) | The setup and the feed built twice for the console and the window, and the feed's lists missing from the console |
| [game-calls.md](game-calls.md) | Bridge files that write Lua text and call the tuner client themselves |
| [action-specs.md](action-specs.md) | An action's name, fields, and description written in several bridge files |
| [state-sections.md](state-sections.md) | A `sections` argument on `get_state`, so a model re-reads only the sections an action changed |
| [console-curly-quotes.md](console-curly-quotes.md) | Console log lines with a curly apostrophe that break when they wrap, while the log file keeps them whole |
| [optional-reason.md](optional-reason.md) | A setting that makes the `reason` field optional on the action tools, to save output tokens |
| [window-plan-login.md](window-plan-login.md) | The setup form's choice between a plan's own login and the API key, which the Agent SDK mode needs before its flag turns on |
| [control-api-late-error.md](control-api-late-error.md) | A control API call that throws after its headers went out, which makes the 500 handler throw with no handler |
| [stash-split-copies.md](stash-split-copies.md) | The core mod's stash, which copies the rest of the text for each piece it cuts |
| [frame-decoder-copies.md](frame-decoder-copies.md) | The tuner frame decoder, which copies a large frame once for each read that carries part of it |