# Setup

How the control layer applies a setup for the next start and signs in to a plan, and how the window sets up the run mode, provider, sign-in, model, and effort in one form. Part of the [control layer](README.md).

## Applied setup

The applied setup is what the next start plays: the model with its price, the run mode, and the runner built for them. The control layer holds it apart from `config.model`, which is the config file's model.

`applySetup` builds it with `buildSetup` in `src/control/setup.ts`, which checks and prices the choice with `resolveChoice` in the [setup module](../../picker/setup-module.md), then builds the runner:

1. `checkSetup` checks the provider with nothing fetched, so a provider that isn't ready fetches nothing.
2. In a mode with a [plan login](../../picker/sign-in.md#plan-login), the plan login gets the sign-in that the choice names, or the plan when it names none. The model list depends on it.
3. `modelOptions` fetches the provider's list, and `checkSetup` checks the choice against it.
4. The price comes from the model's entry in the list, and the provider builds the runner for the model.

- The status's `setup` is `none` until a setup is applied, `checking` while one is checked, and `applied` after.
- A choice that can't play returns `errors` and `problems`, which names the field each error is about, and changes nothing. A runner keeps the sign-in it was built with, so the applied setup still plays as before.
- With `save`, the model goes to the config file and to `config.model`. A save that fails logs a warning, and the setup still applies.
- The action is read again once the check ends, so a quit during the check applies nothing.
- A start plays the applied setup. With none, the `start` action refuses with the reason, as the [actions](actions.md) say.

## Sign-in

`signIn(provider, { keep })` calls `signInToPlan` in `src/control/sign-in.ts`, which saves `keep` to [`keepPlanSignIn`](../../settings.md), then runs the sign-in of the provider's [subscription token](../../run-modes/subscription-token.md) mode with it. It returns the sign-in's reason when it fails, and a provider with no such mode gets a reason too.

- The answer saves before the sign-in, so a cancelled sign-in still keeps it. A save that fails logs a warning, and the sign-in still runs with `keep`.
- `npm run ask` calls `signInToPlan` itself, since it has no control layer.
- The status's `signIn` is `waiting` while the sign-in runs, which may wait up to five minutes for the browser, and `none` otherwise.

## Form

The window starts on setup, with one form that reads the [setup module](../../picker/setup-module.md), as the console's [picker](../../picker/README.md) does:

- The run modes and their providers come from `setupOptions`. A provider that isn't ready shows its reason.
- In a mode with a plan login, the sign-in choices come from `signInOptions` once the provider is picked.
- The model and effort fields stay off, with the provider's reason, until the provider is ready. Then the form fills the model field from `modelOptions`, and the effort field from the chosen model.
- `checkSetup` names each field that can't play, with the sign-ins and the models the form has read.
- **Save** sends the choice to `applySetup`, which checks it again against the provider's own list, as the [applied setup](#applied-setup) describes.

## What the window adds

The window adds what the console doesn't ask:

- **API key.** When a provider has no key, the form shows a key field. The bridge holds a new key in memory, so the provider is ready and its models list, and writes it to the config file only when the setup is saved.
- **ChatGPT sign-in.** The [sign-in](../../run-modes/subscription-token.md) opens the browser as it does today, and the window shows that it waits for it. Once it ends, the form lists the models.
- **Keep me signed in.** A checkbox at the sign-in, off by default. When it is off, the bridge keeps the plan tokens in memory only, and you sign in on each start of the bridge. The config file remembers the answer.

  The console's picker asks the same question before each sign-in that opens the browser, as its [sign-in](../../picker/sign-in.md#browser-sign-in) says.

## Decisions

| Decision | Reason |
| --- | --- |
| `applySetup` fetches the provider's model list itself, and takes the price from it | The bridge never plays a price that a front end sent, and the window sends its setup over HTTP. The cost is a second request for the list after the console's picker |
| The sign-in is a control call with its own state, not a step of the picker | The window signs in from its form, apart from any setup, and shows that it waits. One call gives both front ends the same saved answer and the same refusals |
| `sign-in` acts only in `idle` | A sign-in replaces the tokens that a playing run calls the model with |
| The applied setup is held apart from `config.model` | A setup applied without `save` leaves the config file's model as it was, so the picker and the config file still show the saved one |
| A choice that can't play changes nothing | The run plays on the last setup that could play, as a refused limit keeps the last limit |
| The setup state is a field of the status, not a phase | A check can run while no run plays, and the phase says only where the run is |
| The window fills one form from the setup module, not the picker's questions | A form shows every field at once and changes any of them in any order, which the picker's one question at a time can't. Both read the setup module, so the rules have one copy, with its tests |
| The model and effort fields stay off until the provider is ready | The provider's own list needs its key or its plan's token, and shows only the models that login can use. OpenRouter's list needs no key, but holds models the key may not reach, which would fail only when a run starts |
| A typed key stays in memory until the setup is saved | The model list needs the key before **Save**, and a key that is never saved stays off the disk |
