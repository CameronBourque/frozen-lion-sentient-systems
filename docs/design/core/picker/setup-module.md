# Setup module

How the bridge lists the setup choices that the console's [picker](README.md) and the [window's form](../bridge-window/control/setup.md) both offer, apart from how either asks.

## Calls

`src/model/setup.ts` has these calls:

- `setupOptions(config, providers)` lists each run mode with its providers, whether each is ready, the reason when it isn't, and its sign-in label when it signs in through the browser. It reads no model list and checks no plan login.
- `signInOptions(config, providers, mode, provider)` lists the plan login and the API key for one provider's mode, each ready or with its reason, as [plan login](sign-in.md#plan-login) describes.
- `modelOptions(config, providers, mode, provider, facts)` lists the provider's models. While the provider isn't ready, it refuses with the reason and fetches nothing.

`modelOptions` fetches the provider's list and OpenRouter's facts at once, and keeps the models that the [model menu](menus.md) offers. Each model has:

- its label, with its price in API key mode,
- the price that a pick saves, which is none outside API key mode,
- its efforts, each with its label,
- a warning when OpenRouter lists no price for it, since the log then shows no cost.

When OpenRouter's list fails, `modelOptions` still lists every model, with a warning. When the provider's list fails or keeps no model, it refuses with the reason.

The front ends don't call `modelOptions` themselves. They read the lists through the control layer's [model lists](../bridge-window/control/setup.md#model-lists), which keep each one for the setup that applies the pick.

## Check

A `SetupChoice` is the run mode, the provider, the model, the effort, and the sign-in for a mode with a plan login. It has no price, since the model's option gives it.

`checkSetup(config, providers, choice, fetched)` returns the reason for each field that can't play, and an empty result when the choice can play:

- the provider, when none is picked, it has no such mode, or the mode isn't ready,
- the sign-in, when it isn't one of the sign-ins, or isn't ready,
- the model, when none is picked or the list doesn't hold it,
- the effort, when none is picked or the model doesn't offer it.

`fetched` holds the sign-ins and the models that the front end already read. Without the sign-ins, `checkSetup` skips the sign-in check. Without the models, it skips the check that the list holds the model, and the effort check.

`savedModelWarning` and the picker's **What now?** menu check the saved model this way, with neither.

`resolveChoice(config, providers, list, choice)` reads the models with `list` first, then checks the choice against them and gives the model its price from them, as the [applied setup](../bridge-window/control/setup.md#applied-setup) describes.

`applySetup` and `npm run ask` call it, each with its model lists. It returns only the model's own warning, since the list logged its warnings when it was read.

## Decisions

| Decision | Reason |
| --- | --- |
| The setup module checks a plan login only for the chosen provider | The Agent SDK's check opens a session, which starts Claude Code. Checking it in `setupOptions` would hold up the **Run mode** menu and each open of the window's form |
| `modelOptions` refuses while the provider isn't ready | The provider's list needs its key or its plan's token. An empty key gets the provider's 401 in place of the reason, and the window shows the reason on the model and effort fields |
| `checkSetup` checks only what it is given, and never fetches | The plan check opens an Agent SDK session, and the model list is a request to the provider. The front end has already read both for its menus or its form, and `npm run ask` without a terminal has neither |
| The rules return data and warnings, and never ask | The picker asks in menus and the window in a form. Each reads the same options, so neither copies the rules |
