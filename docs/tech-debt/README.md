# Tech debt

Known debt in the code and docs, with the proposed fix for each. Each file follows [rules/docs.md](../rules/docs.md#tech-debt). A debt doesn't block a roadmap step unless the step says so.

Add each new debt as a file, and list it in a table of File and Debt, in the order to work on them. A later debt can depend on an earlier one, as its file says.

| File | Debt |
| --- | --- |
| [feed-scroll-position.md](feed-scroll-position.md) | Feed lists in the bridge window that show at their oldest record when their tab is chosen |
| [state-sections.md](state-sections.md) | A `sections` argument on `get_state`, so a model re-reads only the sections an action changed |
| [console-curly-quotes.md](console-curly-quotes.md) | Console log lines with a curly apostrophe that break when they wrap, while the log file keeps them whole |
| [optional-reason.md](optional-reason.md) | A setting that makes the `reason` field optional on the action tools, to save output tokens |
