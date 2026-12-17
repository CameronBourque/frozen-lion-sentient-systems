# Setup

How the control layer applies a setup for the next start and signs in to a plan, and how the window sets up the run mode, provider, sign-in, model, and effort in one form. Part of the [control layer](README.md).

## Applied setup

The applied setup is what the next start plays: the model with its price, the run mode, and the runner built for them. The control layer holds it apart from `config.model`, which is the config file's model.

`applySetup` builds it in `src/control/setup.ts`, and the `setup` [command](README.md#calls) calls it. The [setup module](../../picker/setup-module.md) checks the provider first, so one that isn't ready fetches nothing.

Then it checks the choice against the provider's list from the [model lists](#model-lists), the same one the menu or the form read, and takes the price from the model's entry. The provider then builds the runner for the model.

- The status's `setup` is `none` until a setup is applied, `checking` while one is checked, and `applied` after.
- A choice that can't play returns `errors` and `problems`, which names the field each error is about, and changes nothing. A runner keeps the sign-in it was built with, so the applied setup still plays as before.
- With `save`, the model goes to `model` through the [settings store](../../bridge/settings.md#settings-store), with its provider's [held API key](#api-key). A save that fails logs `setting_warning`, keeps the model for the session, and the setup still applies.
- The action is read again once the check ends, so a quit during the check applies nothing.
- A start plays the applied setup. With none, the `start` action refuses with the reason, as the [actions](actions.md) say.

## Model lists

`modelOptions(listed)` reads the provider's models for a run mode, a provider, and a sign-in, through `modelLists` in `src/control/model-lists.ts`.

The picker's model menu, the window's form, and `applySetup` all read through it, so a pick fetches the list once. `npm run ask` makes its own, since it has no control layer.

- Each read first gives a [plan login](../../picker/sign-in.md#plan-login) the sign-in that the choice names, or the plan when it names none, because the list and the runner depend on it.
- A list that loaded is kept for 5 minutes, one for each run mode, provider, and sign-in. A later read in that time fetches nothing. A list that failed isn't kept.
- A fetch logs the list's warnings as `model_warning`, such as OpenRouter's list failing, once. A kept list still returns them, and logs nothing.
- A sign-in drops every kept list, since it can change the token that a list needs.
- `modelOptions` acts in every state, since it only reads. A list read while a run plays changes the plan login's sign-in, but a runner keeps the one it was built with.

## API key

The `api-key` command holds a key for the session, for a provider that has none or a key to replace, through `setApiKey(provider, key)`. Its action shares the `setup` action's `when`, since the key is part of the setup.

- It trims the key and refuses an empty one. Otherwise it sets the key in the config in memory with the store's `set`, where a key from the [environment](../../bridge/settings.md) goes, so the provider is ready and its models list.
- It drops the kept [model lists](#model-lists), since a new key can list other models.
- It logs `api_key_set` with the provider only. No log record holds the key.
- A setup applied with `save` writes its own provider's held key to `providers` in the config file, keeping its comments. A key held for another provider stays off the disk until a setup with that provider is saved.
- A key that can't be saved logs `setting_warning` and holds for the session. A later saved setup doesn't write it again, as no setting tries a failed save twice.

`apiKey(provider)` gives the key that the provider plays on: one held this session, one from the config file, or one from the environment, since all three live in the config in memory. It gives "" for none. The [setup form](../page/setup-form.md#api-key) shows it, so the user can check it.

## Sign-in

Whether to keep a plan's sign-in is a setting of the plan's tokens, apart from signing in. Both calls are in `src/control/sign-in.ts`:

- `setKeepSignIn(keep)` calls `keepPlanSignIn`, which saves `keep` to `keepPlanSignIn` through the [settings store](../../bridge/settings.md#settings-store), then sets the answer on the sign-in of every provider's [subscription token](../../run-modes/subscription-token.md) mode. Its tokens go on or off the disk at once, with no browser, since one answer holds for every plan.
- `signIn(provider)`, which the `sign-in` command calls, calls `signInToPlan`, which runs the sign-in of the provider's subscription token mode. Its tokens save as the last answer set.

- A refusal comes before the wait: the `sign-in` action's reason, or a provider with no such mode. Past them, `signIn` replies `{ ok: true, done }` while the status shows `waiting`, and `done` gives the sign-in's result, as a [command that goes on](README.md#calls) does.
- A sign-in that fails or throws logs `sign_in_failed` with its reason, and `done` gives it in `errors`. The status keeps it too, since the window's reply comes before the browser does.
- The `keep-sign-in` command, which calls `setKeepSignIn`, acts in every phase and while a sign-in waits, since it only moves the tokens: a run and a sign-in that waits read them the same either way. Like every command, it doesn't act while the bridge quits.
- A keep answer that fails to save logs `setting_warning`, and the answer and the plans' tokens still hold for this session, so `keepSignIn()` and the plans agree.
- A front end that asks the question with the sign-in sets the answer first, so a cancelled sign-in still keeps it.
- `npm run ask` calls `keepPlanSignIn` and `signInToPlan` itself, since it has no control layer.
- The status's `signIn` is the last sign-in's state: `{ state: "waiting" }` while it runs, which may wait up to five minutes for the browser, `{ state: "failed", provider, error }` after one that failed, and `{ state: "none" }` before any and after one that worked.
- `keepSignIn()` gives the saved answer, with a blank one as no, so the window's checkbox starts on it.

## Form

The window sets up the built-in agent in one [form](../page/setup-form.md) that reads the [setup module](../../picker/setup-module.md) through the control layer's option reads and the [control API](control-api.md), as the console's [picker](../../picker/README.md) does:

- The run modes and their providers come from `setupOptions`. A provider that isn't ready shows its reason.
- In a mode that signs in through the browser, the form's [sign-in](../page/setup-form.md#sign-in) calls `signIn`. The choice between a plan login and the API key, from `signInOptions`, waits for the Agent SDK mode, as the [tech debt](../../../../tech-debt/window-plan-login.md) says.
- The model field reads the control layer's [`modelOptions`](#model-lists) once the provider is ready, as [setup-form.md](../page/setup-form.md#fields) says.
- `checkSetup` names each field that can't play, with the sign-ins and the models the form has read.
- **Save** sends the choice to `applySetup`, which checks it again against the provider's own list, as the [applied setup](#applied-setup) describes.

## What the window adds

The window adds what the console doesn't ask:

- **API key.** When a provider has no key, the form shows a key field. The bridge [holds the key](#api-key) in memory, so the provider is ready and its models list, and writes it to the config file only when the setup is saved.
- **ChatGPT sign-in.** The [sign-in](../../run-modes/subscription-token.md) opens the browser as it does today, and the window shows that it waits for it. Once it ends, the form lists the models.
- **Keep me signed in.** A checkbox at the sign-in, which starts on the saved answer, or off while none is saved. Each change calls `setKeepSignIn` at once, so a plan that is signed in already needs no new sign-in.

  When it is off, the bridge keeps the plan tokens in memory only, and you sign in on each start of the bridge. The config file remembers the answer.

  The console's picker asks the same question before each sign-in that opens the browser, as its [sign-in](../../picker/sign-in.md#browser-sign-in) says.

## Decisions

| Decision | Reason |
| --- | --- |
| `applySetup` checks the choice against the provider's list in the control layer, and takes the price from it | The bridge never plays a price that a front end sent, and the window sends its setup over HTTP |
| The control layer keeps each model list for 5 minutes, and both the menus and `applySetup` read it | The list can't travel with a choice that the window sends over HTTP, so the bridge keeps the one it read. A second fetch for the apply cost a request and logged a failed OpenRouter list twice |
| A kept list lasts 5 minutes | It covers a menu or a form left open while the user decides, and a list older than that fetches again, in case the provider changed it |
| A sign-in drops the kept lists | A new plan token can change which models the provider lists |
| The sign-in is a control call with its own state, not a step of the picker | The window signs in from its form, apart from any setup, and shows that it waits. One call gives both front ends the same saved answer and the same refusals |
| The status keeps a failed sign-in's reason until the next sign-in | The window's reply comes before the browser does, and the status is what tells it the wait ended. The reason in the same snapshot needs no log parsing, and a form opened later still shows it |
| `sign-in` acts only in `idle` | A sign-in replaces the tokens that a playing run calls the model with |
| The applied setup is held apart from `config.model` | A setup applied without `save` leaves the config file's model as it was, so the picker and the config file still show the saved one |
| A choice that can't play changes nothing | The run plays on the last setup that could play, as a refused limit keeps the last limit |
| The setup state is a field of the status, not a phase | A check can run while no run plays, and the phase says only where the run is |
| The window fills one form from the setup module, not the picker's questions | A form shows every field at once and changes any of them in any order, which the picker's one question at a time can't. Both read the setup module, so the rules have one copy, with its tests |
| The model and effort fields stay off until the provider is ready | The provider's own list needs its key or its plan's token, and shows only the models that login can use. OpenRouter's list needs no key, but holds models the key may not reach, which would fail only when a run starts |
| A typed key stays in memory until the setup is saved | The model list needs the key before **Save**, and a key that is never saved stays off the disk |
| A saved setup writes only its own provider's held key | The user saves the setup they chose. A key typed for a provider they then didn't pick may be a mistake, and stays off the disk |
| A key that can't be saved isn't written by a later saved setup | The store warns and keeps every setting for the session the same way. A file that refused one write would likely refuse the next |
| A typed key goes into the config in memory, where an environment key goes | Every provider already reads its key from there, so the key needs no path of its own to reach the readiness check, the model list, and the runner |
