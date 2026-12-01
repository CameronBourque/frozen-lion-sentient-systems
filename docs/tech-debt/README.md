# Tech debt

Known debt in the code and docs, with the proposed fix for each. Each file follows [rules/docs.md](../rules/docs.md#tech-debt). A debt doesn't block a roadmap step unless the step says so.

Add each new debt as a file, and list it in a table of File and Debt, in the order to work on them. A later debt can depend on an earlier one, as its file says.

| File | Debt |
| --- | --- |
| [congress-vote-turn-end.md](congress-vote-turn-end.md) | `vote_in_congress` ends the game turn, but the agent loop plays on and can lose the next turn |
| [headless-run-mode.md](headless-run-mode.md) | Without a terminal, the bridge plays in API key mode even when the saved model is on a plan |
| [evaluate-several-logs.md](evaluate-several-logs.md) | `npm run evaluate` reads one log file, but a full game spans several |
| [stash-overlap.md](stash-overlap.md) | Two stash reads at the same time can get each other's JSON |
| [action-wrappers.md](action-wrappers.md) | Most action files only build a Lua call string, and text goes into Lua in three ways |
| [unused-run-code.md](unused-run-code.md) | A CLI run mode that no provider has, and a runner `spend` that nothing reads |
| [atomic-file-writes.md](atomic-file-writes.md) | The memory store and the config file overwrite their files in place |
| [decision-read.md](decision-read.md) | The decision tools read the plan and the whole journal to get the decision records |
| [civilopedia-section-case.md](civilopedia-section-case.md) | `read_civilopedia` matches a section ID with a page ID only in the exact case |
| [snippet-utf8-cut.md](snippet-utf8-cut.md) | A Civilopedia search snippet can end inside a UTF-8 character |
| [legacy-percent-scan.md](legacy-percent-scan.md) | The governments choice scans `ModifierArguments` for each government on every `get_choices` |
| [duplicate-file-listing.md](duplicate-file-listing.md) | Five scripts repeat the file listing code, and two trade route functions repeat a player list |
| [lua-coverage-hook.md](lua-coverage-hook.md) | luacov runs its line hook in Lua, because CI doesn't install `cluacov` |
| [lua-test-loads.md](lua-test-loads.md) | Each Lua test compiles the core mod's files from disk again |
| [ci-test-jobs.md](ci-test-jobs.md) | The TypeScript tests wait for the Lua tests in one CI job |
| [ci-lua-cache.md](ci-lua-cache.md) | CI builds Lua and installs busted and luacov on every run |
| [state-sections.md](state-sections.md) | A `sections` argument on `get_state`, so a model re-reads only the sections an action changed |
| [optional-reason.md](optional-reason.md) | A setting that makes the `reason` field optional on the action tools, to save output tokens |
