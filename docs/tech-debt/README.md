# Tech debt

Known debt in the code and docs, with the proposed fix for each. Each file follows [rules/docs.md](../rules/docs.md#tech-debt). A debt doesn't block a roadmap step unless the step says so.

Add each new debt as a file, and list it in a table of File and Debt, in the order to work on them. A later debt can depend on an earlier one, as its file says.

| File | Debt |
| --- | --- |
| [defeated-agents-check.md](defeated-agents-check.md) | A run that ends as game over once every agent it has played is defeated, while an agent it hasn't played yet lives |
| [state-sections.md](state-sections.md) | A `sections` argument on `get_state`, so a model re-reads only the sections an action changed |
| [console-curly-quotes.md](console-curly-quotes.md) | Console log lines with a curly apostrophe that break when they wrap, while the log file keeps them whole |
| [macos-linux-releases.md](macos-linux-releases.md) | The bridge window's installer and the bridge executable for macOS and Linux |
| [optional-reason.md](optional-reason.md) | A setting that makes the `reason` field optional on the action tools, to save output tokens |
| [menu-script-after-exit.md](menu-script-after-exit.md) | An error in the agent players mod's menu script after a game, which can leave the lobby unable to start one |
| [main-menu-script.md](main-menu-script.md) | The main menu entry added from a replaced `Test.lua`, not from the `MainMenu` state that owns the menu |
| [great-wall-under-fog.md](great-wall-under-fog.md) | An agent's Great Wall that shows through your fog, and a fix that may crash a late game |
| [notifications-at-a-switch.md](notifications-at-a-switch.md) | Your notification list that shows an agent's for about 5 s a round late in a game |
