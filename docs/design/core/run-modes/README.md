# Run modes

How agents reach a model: with an API key, a subscription token, or a provider's agent SDK, and later a provider's CLI. The picker asks for the run mode first, and each mode lists only the providers that support it. Part of the [bridge](../bridge/README.md).

| File | Covers |
| --- | --- |
| [modes.md](modes.md) | The run modes, who runs the tool loop in each, how the user signs in, and which providers have them |
| [providers.md](providers.md) | How each provider lists the run modes it supports, and what each mode gives the picker and the runner |
| [run-mode-menu.md](run-mode-menu.md) | How the picker asks for the run mode, and the menus that follow it in each mode |
| [runners.md](runners.md) | How the agent SDK and CLI modes replace the bridge's agent loop for a turn, and the check a mode must pass first |
| [subscription-token.md](subscription-token.md) | How agents play on a ChatGPT plan: the browser sign-in, the token refresh, and the plan calls |
| [anthropic-agent-sdk-runner.md](anthropic-agent-sdk-runner.md) | How Anthropic agents play through the Claude Agent SDK: the `query()` options, the sign-in menu, and the flag |
