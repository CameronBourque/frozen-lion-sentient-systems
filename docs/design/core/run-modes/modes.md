# Modes

The run modes, who runs the tool loop in each, how the user signs in, and which providers have them. Part of [run modes](README.md).

The run modes differ in who runs the tool loop and how the user signs in. A [CLI](runners.md#cli) mode is planned.

| Run mode | `RunMode` | Who runs the tool loop | Sign-in | Providers |
| --- | --- | --- | --- | --- |
| **API key** | `api-key` | The bridge's [agent loop](../../agents/turn-loop/README.md), through the [model client](../bridge/model-client.md) | An API key in `providers` in the [config file](../bridge/settings.md) | Anthropic, OpenAI, Google, xAI |
| **Subscription token** | `subscription` | The bridge's agent loop, through the model client | The provider's browser sign-in for the user's plan | OpenAI, on a ChatGPT plan |
| **Agent SDK** | `agent-sdk` | The provider's agent SDK | The provider's own login for the user's plan | Anthropic, behind a flag |

`RUN_MODES` in `src/model/run-modes.ts` lists the modes in this order, with the label that the menus, the log, and the bridge window show for each. The file imports nothing, so the window's page can bundle it.

For a provider with more than one plan mode, the bridge offers the first that works, in this order:

1. Subscription token, because the bridge keeps its own loop, so every feature works the same as with an API key.
2. Agent SDK, when it passes the [parity check](runners.md#parity-check).
3. CLI, when the provider has no agent SDK that passes, and its CLI passes the same check.

[findings/plan-access/](../../../findings/plan-access/README.md) has what each provider allows. Google offers no plan mode, so it is API key only. xAI is API key only until xAI says whether the bridge may use its plan sign-in.

## Decisions

| Decision | Reason |
| --- | --- |
| A subscription token comes first, then an agent SDK, then a CLI | A token keeps the bridge's own loop, so nothing is lost. An SDK runs its own loop, and a CLI adds a process and output to parse |
| The run modes and their labels have a file of their own that imports nothing | The bridge's log line and the window's page name a mode with one label. `src/model/providers/provider.ts` holds the provider's shape, which may come to import code the page can't bundle |
| A plan mode leaves the price unset | A plan has no price per token. An estimate at API prices would make cost limits stop runs that cost the user nothing more |
