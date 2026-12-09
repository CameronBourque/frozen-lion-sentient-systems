# Setup module

How the bridge lists the setup choices that the console's [picker](picker.md) and the [window's form](bridge-window/setup.md) both offer, apart from how either asks.

## Calls

`src/model/setup.ts` has these calls:

- `setupOptions(config, providers)` lists each run mode with its providers, whether each is ready, the reason when it isn't, and its sign-in label when it signs in through the browser. It reads no model list and checks no plan login.
- `signInOptions(config, providers, mode, provider)` lists the plan login and the API key for one provider's mode, each ready or with its reason, as [plan login](picker.md#plan-login) describes.
- `modelOptions(config, providers, mode, provider, facts)` lists the provider's models. While the provider isn't ready, it refuses with the reason and fetches nothing.

`modelOptions` fetches the provider's list and OpenRouter's facts at once, and keeps the models that the [model menu](picker.md#menus) offers. Each model has:

- its label, with its price in API key mode,
- the price that a pick saves, which is none outside API key mode,
- its efforts, each with its label,
- a warning when OpenRouter lists no price for it, since the log then shows no cost.

When OpenRouter's list fails, `modelOptions` still lists every model, with a warning. When the provider's list fails or keeps no model, it refuses with the reason.

## Decisions

| Decision | Reason |
| --- | --- |
| The setup module checks a plan login only for the chosen provider | The Agent SDK's check opens a session, which starts Claude Code. Checking it in `setupOptions` would hold up the **Run mode** menu and each open of the window's form |
| `modelOptions` refuses while the provider isn't ready | The provider's list needs its key or its plan's token. An empty key gets the provider's 401 in place of the reason, and the window shows the reason on the model and effort fields |
| The rules return data and warnings, and never ask | The picker asks in menus and the window in a form. Each reads the same options, so neither copies the rules |
