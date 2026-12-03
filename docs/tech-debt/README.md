# Tech debt

Known debt in the code and docs, with the proposed fix for each. Each file follows [rules/docs.md](../rules/docs.md#tech-debt). A debt doesn't block a roadmap step unless the step says so.

Add each new debt as a file, and list it in a table of File and Debt, in the order to work on them. A later debt can depend on an earlier one, as its file says.

| File | Debt |
| --- | --- |
| [doc-counts.md](doc-counts.md) | Docs state counts of what the repo holds, which go stale when it changes |
| [ci-test-jobs.md](ci-test-jobs.md) | The TypeScript tests wait for the Lua tests in one CI job |
| [ci-lua-cache.md](ci-lua-cache.md) | CI builds Lua and installs busted, luacov, and cluacov on every run |
| [state-sections.md](state-sections.md) | A `sections` argument on `get_state`, so a model re-reads only the sections an action changed |
| [optional-reason.md](optional-reason.md) | A setting that makes the `reason` field optional on the action tools, to save output tokens |
