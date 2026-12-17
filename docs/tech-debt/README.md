# Tech debt

Known debt in the code and docs, with the proposed fix for each. Each file follows [rules/docs.md](../rules/docs.md#tech-debt). A debt doesn't block a roadmap step unless the step says so.

Add each new debt as a file, and list it in a table of File and Debt, in the order to work on them. A later debt can depend on an earlier one, as its file says.

| File | Debt |
| --- | --- |
| [state-sections.md](state-sections.md) | A `sections` argument on `get_state`, so a model re-reads only the sections an action changed |
| [console-curly-quotes.md](console-curly-quotes.md) | Console log lines with a curly apostrophe that break when they wrap, while the log file keeps them whole |
| [optional-reason.md](optional-reason.md) | A setting that makes the `reason` field optional on the action tools, to save output tokens |
| [window-plan-login.md](window-plan-login.md) | The setup form's choice between a plan's own login and the API key, which the Agent SDK mode needs before its flag turns on |
| [keep-sign-in-checkbox.md](keep-sign-in-checkbox.md) | The setup form's keep checkbox, which takes effect only with a click on the sign-in button |
| [tray-icons.md](tray-icons.md) | More than one tray icon for the bridge window app, from dev runs that ended at once, and no Quit in the window |
