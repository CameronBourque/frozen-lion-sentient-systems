# Runners

How the agent SDK and CLI modes replace the bridge's agent loop for a turn, and the check a mode must pass first. Part of [run modes](README.md).

The agent SDK and CLI modes run their own tool loop, so they replace the bridge's agent loop for a turn. The model client stays out of it.

An `AgentRunner` in `src/agents/runners/` runs one turn. `runTurn(turn, signal)` takes the system prompt, the turn message, the MCP tools, and the turn limits. It returns how the turn ended. [turn-loop/](../../agents/turn-loop/README.md#runners) has the interface.

The API key and subscription token modes share one runner, the bridge's own loop. Each agent SDK and each CLI adds one.

## Parity check

An agent SDK or a CLI becomes a run mode for a provider only when it does everything the bridge's own loop does:

- replace the system prompt with the one from [prompt.md](../../agents/prompt.md#public-calls),
- offer only the bridge's MCP tools, with every built-in tool off,
- load no user or project files, such as `CLAUDE.md` or `AGENTS.md`,
- show each tool call and its input as it happens, so the log has each `reason`,
- end the turn when the agent calls `end_turn`, and keep the [turn limits](../../agents/turn-loop/failure-handling.md),
- stop the call in progress on the stop key,
- report each call's input, output, cache read, and cache write tokens, for the spending limits,
- take the model and the effort, and list the models,
- start a fresh context each turn.

## Anthropic Agent SDK runner

`@anthropic-ai/claude-agent-sdk` passes the check on its docs. [anthropic-agent-sdk-runner.md](anthropic-agent-sdk-runner.md) has its options, its sign-in, and the flag that keeps it off until Anthropic approves.

## CLI

A planned run mode, `cli`, that starts the provider's CLI once per turn and signs in with the CLI's own login. Its picker menus would be provider, a check that the CLI is installed and logged in, then model and effort.

No provider needs it yet, so it has no row in `RUN_MODES` in `src/model/providers/provider.ts`, and the config file doesn't accept it. The OpenAI subscription token does all that Codex CLI would, and Gemini CLI no longer serves personal accounts. The mode's row comes back with its first provider.

## Decisions

| Decision | Reason |
| --- | --- |
| A planned mode that no provider has gets no menu row and no config value until its first provider | A row that no provider can ever fill, and a saved mode that can't play, are code that does nothing. Adding the mode back is one row in `RUN_MODES` |
| An agent SDK or a CLI must pass the parity check | Users get the same game in every mode. A mode that loses the log, the limits, or the stop key isn't worth offering |
| The Claude flag is a constant in the code, not a config setting | A setting would let anyone turn it on before Anthropic approves, which is the same as offering it. Tests turn it on through injection |
