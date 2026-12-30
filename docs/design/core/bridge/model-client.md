# Model client

How the bridge calls a model: one interface over every provider, through the Vercel AI SDK. Part of the [bridge](README.md).

You pick the model and its effort in `model` in the [config file](settings.md), through the [picker](../picker/README.md) when the bridge starts. The picker lists each provider's models from its own API.

`callModel(target, request)` in `src/model/client.ts` sends a system prompt, the messages, and the tools to the target's model, with the effort as the SDK's `reasoning` setting, and returns the model's text and tool calls.

It also returns the reply as the SDK's messages, reasoning included, which the agent loop sends back on its next call. The target also names the provider, for the error messages.

`callModel` streams every call with the SDK's `streamText`, in every run mode, and returns once the stream ends.

Each tool has a name, a description, and a JSON Schema for its input, as the MCP tools do. The client returns each tool call without running it.

Each provider's API key mode, from `apiKeyMode` in `src/model/providers/api-key.ts`, builds the model for that provider: Anthropic, OpenAI, Google, or xAI, each through its `@ai-sdk/` package. [run-modes/providers.md](../run-modes/providers.md) has the provider files.

It reads the API key from `providers` in the [config file](settings.md), which an environment variable fills when it is blank, and fails with the field to set when the key is empty or missing.

## Model lists

`listModels(provider, lister, credential)` in `src/model/list-models.ts` lists a provider's models through its own API, with `fetch`, and reads every page.

The credential is the API key, or the plan token in a subscription token mode. Each provider file has its own lister, with the list's URL, headers, and page shape.

The provider's list shows the models the user's key can use. Anthropic lists the newest first, and the OpenAI and xAI lists are sorted newest first.

OpenAI lists each dated snapshot beside its alias, so the list drops an ID that ends in a date: the full date, or in an older one, the month and day. Google's IDs lose their `models/` prefix, which the SDK doesn't take.

xAI's list is `/v1/language-models`, which leaves out its image and video models.

A refused request, a network error, or an answer of the wrong shape fails the whole list, with a reason the picker can show.

## Failures

`callModel` returns a failure instead of throwing. Each failure has a `kind`, from a table in `src/model/client.ts` that lists every failure the bridge knows, with how to spot it and its message. The first row that matches wins. A failure that matches no row is `other`.

- **A rate limit or a server error**, such as 429, 500, or 529, retries up to 3 times through the SDK's own retry, with backoff from 2 seconds, or after the provider's `Retry-After`. The SDK retries only before any output arrives.

  After the last try, the failure gives the number of tries and the last error. It is marked `passing`, and the [agent loop](../../agents/turn-loop/failure-handling.md#passing-failures) calls the model again after a longer wait.
- **A failure that may pass** after output starts is marked `passing` too: an error the provider's package marks retryable, such as an overloaded server, or a dropped connection, which fetch reports as `terminated`.
- **A refused credential**, 401 or 403, doesn't retry. It is marked `auth`, with the fix for the run mode in `ModelTarget`. An API key's fix names `providers.<provider>.apiKey` and its variable, and a plan's says to sign in again. The agent loop stops the turn.
- **A plan's error codes** each have a kind, matched in the error's `responseBody`, which also holds a mid-stream `response.failed` frame. [run-modes/subscription-token.md](../run-modes/subscription-token.md) lists them.
- **Any other error** is marked `other` and gives its message.

## Usage

`callModel` returns each call's input and output tokens, and how many input tokens it read from the provider's prompt cache or wrote to it. Each provider reports these counts itself. A count the provider doesn't report is 0.

`logModelCall` in `src/model/usage.ts` logs the tokens at the decisions level, as `model_call`. The record also has the call's cost in US dollars, with uncached input, cache reads, cache writes, and output each at its own price in `model.price`.

The record names the `player` whose turn made the call, so each agent's cost can be told apart. `npm run ask` plays no turn and leaves it out.

The record names the run mode too, as `mode`, because the bridge logs `model_chosen` only when a setup is applied, often in an earlier log file. A game's log files then say how each call ran. Logs from before the field have no `mode`.

A request can carry a `cacheKey`. The agent loop sends one key per agent, `player-<id>`. Every call of its turns starts with the same system prompt and tools, and every call in a turn with the same turn message.

The target's `cache` turns the key into the provider's own options, on the system message, on the call, and in the request's headers. Each provider file has its own, which its run modes put in the target, and `callModel` sends what it returns without knowing the provider:

- **OpenAI** sends the key as its prompt cache key, in both run modes. OpenAI sends calls with the same key to the same cache, and calls without one can land on another cache and miss.

  A ChatGPT plan ignores that key and gives each call a random one, so plan mode also sends the key as a `session-id` header, as Codex does. [run-modes/subscription-token.md](../run-modes/subscription-token.md) has the check that found it.
- **Anthropic** caches only up to a breakpoint, so every call marks two. One on the system prompt caches it with the tools before it, which a turn's first call reads. One on the call caches up to its last message, which the next call in the turn reads.
- **xAI** sends the key as its prompt cache key, as OpenAI does.
- **Google** has none. Gemini caches repeated prompt starts on its own. Its explicit cache is a stored resource the bridge would create and pay to keep.

A cache read or write with no cache price counts as plain input, at the input price. When the call used input or output with no price, the record has no cost.

## Checking a model

`npm run ask` checks a model without the game. It reads `tmp/sentient-systems.yaml`, runs the picker in a terminal, and sends the chosen model one prompt with one fake tool, `report_civilization`, in the picked run mode.

It prints the tool call, such as `report_civilization({"name":"Rome"})`, and logs the call's tokens and cost.

It exits with code 1 when the config has errors, no model can be built, the call fails, or the model calls no tool. A model that writes text and calls no tool doesn't get tools through, and the script prints the text.

## Decisions

| Decision | Reason |
| --- | --- |
| Any LLM provider, through the Vercel AI SDK | Users bring their own provider. Testing decides which models are good enough |
| Anthropic, OpenAI, Google, and xAI | Several providers give testing a choice of models. Another provider is one package and one line |
| An empty key fails before the SDK sees it | The SDK falls back to its own environment variable, such as `GOOGLE_GENERATIVE_AI_API_KEY`, when the key is empty. The bridge reads only the variables in [settings.md](settings.md), so the log always says where a key came from |
| The effort levels are a record checked against the SDK's `reasoning` type | The SDK exports the levels only as a type. A record needs every level and allows no others, so typecheck fails when an SDK update adds or drops one |
| The model lists come from each provider's API, with `fetch` | The SDK packages hold their model names only as types. `fetch` is in Node, so the lists need no package |
| Two Anthropic breakpoints, on the system prompt and on the call | The request's breakpoint moves to each call's last message, so a turn reads its own calls. The system prompt's stays put across turns, so a new turn message doesn't lose the system prompt and tools. Anthropic allows 4 |
| Each provider file has its cache options, and the client only sends them | The options are facts about each provider. The client stays one path for every provider, and a provider adds its caching in its own file |
| No Google cache options | Gemini already caches a repeated start on its own. An explicit cache would add a stored resource to create, renew, and pay for, for a start that the implicit cache already covers |
| The cache options can set headers | A ChatGPT plan takes its cache key only from a header |
| One OpenAI prompt cache key per agent, not per turn | The system prompt and tools are the same on every turn, so a turn's first call can still read them from the cache |
| Cached tokens with no cache price count as plain input, and the log shows a cost only when input and output have prices | Every cached token is still an input token, so the input price is a fair stand-in. Without an input or output price there is nothing to stand in |
| Retries use the SDK's own retry, with `maxRetries` set to 3 | It already backs off, honors `Retry-After`, and knows which status codes are worth a retry |
| A failure that may pass is its own kind, `passing`, and the agent loop retries it | The SDK retries only before any output arrives, and waits seconds, where an outage lasts minutes. The loop knows the turn's time limit, so it decides how long to wait |
| Every call streams, in every run mode | A ChatGPT plan takes only streamed calls. One path for every mode means the API key and plan calls fail, retry, and report usage the same way |
| Every known failure has its own kind, and `other` is only for the rest | The agent loop decides by kind, and a new failure is one table row |
| A failed call returns a failure instead of throwing | A failed call is an ordinary event for the agent loop, which decides what to do. An auth failure stops the turn, because every retry would fail the same way |
| The model client returns tool calls and doesn't run them | The agent loop runs each call through the MCP server, so it can count actions and stop at a turn limit |
