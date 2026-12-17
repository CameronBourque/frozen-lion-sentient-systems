# Providers

How each provider lists the run modes it supports, and what each mode gives the picker and the runner. Part of [run modes](README.md).

Each provider is one object in its own file in `src/model/providers/`: `anthropic.ts`, `openai.ts`, `google.ts`, and `xai.ts`. `providers(folder, log, keepPlanSignIn)` in `src/model/providers/index.ts` lists them.

It takes the config file's folder, the logger, and whether the config file keeps a plan's sign-in, since OpenAI's token store keeps the plan's tokens in that folder only when it is kept, and logs its warnings.

The object's type is `ProviderDef` in `src/model/providers/provider.ts`. It has the provider's name and a `modes` record keyed by `RunMode`. Each entry in `modes` is a `ModeSupport` with these functions:

- `ready(config)`, which says whether the provider can play in that mode, or why not, such as a missing API key,
- `signIn`, only in a subscription token mode, with the `label` of its row in the provider menu, `run()`, which gets a valid token: the saved one, a refreshed one, or one from the browser sign-in, and `setKeep(keep)`, which writes the tokens to disk or takes them off it at once, with no sign-in,
- `planLogin`, only in a mode that can play on a plan's own login as well as the provider's API key, as [picker/sign-in.md](../picker/sign-in.md#plan-login) says,
- `listModels(config)`, which lists the models for the picker,
- `runner(config)`, which builds the [runner](runners.md) that plays the agents' turns with the model in `config.model`, or says why it can't.

The API key and subscription token modes are a `CallModeSupport`, which also has `model(config, id)`. It builds the model alone, for a single call such as `npm run ask`. An agent SDK or a CLI mode has no `model`, since the model client can't call it.

A run mode missing from a provider's `modes` isn't available for that provider.

`agentRunner(config, mode, providers)` in `src/model/target.ts` finds the chosen provider's mode and builds its runner, and the bridge plays every turn with it. `modelTarget` finds the same mode and builds its model target, for a single call.

`credentialMode(name, mode, credential, factory, lister)` in `src/model/providers/mode.ts` builds a `CallModeSupport` from these parts. Its runner is `modelClientRunner`, with the model target from the factory:

- a `Credential`, whose `ready` says whether it is ready, `source` gives what a model is built from, and `secret` gives the string a request sends now, or why it can't, such as a refused refresh,
- a factory, which builds the model from the credential's source through the provider's AI SDK package,
- a [lister](../bridge/model-client.md), which lists the models with the credential's secret. A provider file names each lister and its page shape after the run mode, such as `API_KEY_LISTER` and `SUBSCRIPTION_PAGE`, since one URL may answer in another shape in each mode.

`apiKeyMode(name, factory, lister)` in `src/model/providers/api-key.ts` uses `apiKeyCredential`, whose source and secret are both the key in `providers`, as [settings.md](../bridge/settings.md) fills it. Every provider's API key mode uses it.

A subscription token's source is a token store, which its factory reads on each request, as `subscriptionMode` in `src/model/providers/openai.ts` does.

To add a provider, add its file and its entry in `providers`. To add a run mode to a provider, add its entry in `modes`, with its sign-in for a subscription token, or its runner for an agent SDK or a CLI.

## Decisions

| Decision | Reason |
| --- | --- |
| Each provider is one object that lists the run modes it supports | A new provider is one file, and a new mode is one entry, with no change to the picker. `credentialMode` shares the code of every mode that uses the bridge's loop with no base class, like the rest of the bridge's plain functions |
| Every run mode builds its own runner, and only a call mode builds a model | The bridge plays every mode the same way, with no case for who runs the tool loop. A new agent SDK is one entry in `modes`, like a new provider |
| `signIn` is an optional part of `ModeSupport`, and the control layer calls it when the mode has one | Only a subscription token mode signs in. A new plan provider is still one entry, with no change to the picker or the control layer |
