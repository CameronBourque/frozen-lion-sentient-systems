# Setup

How the window sets up the run mode, provider, sign-in, model, and effort in one form, and what it adds to the console's picker. Part of the [bridge window](README.md).

## Form

The window starts on setup, with one form that reads the [setup module](../setup-module.md), as the console's [picker](../picker.md) does:

- The run modes and their providers come from `setupOptions`. A provider that isn't ready shows its reason.
- In a mode with a plan login, the sign-in choices come from `signInOptions` once the provider is picked.
- The model and effort fields stay off, with the provider's reason, until the provider is ready. Then the form fills the model field from `modelOptions`, and the effort field from the chosen model.
- `checkSetup` names each field that can't play, with the sign-ins and the models the form has read.

## What the window adds

The window adds what the console doesn't ask:

- **API key.** When a provider has no key, the form shows a key field. The bridge holds a new key in memory, so the provider is ready and its models list, and writes it to the config file only when the setup is saved.
- **ChatGPT sign-in.** The [sign-in](../subscription-token.md) opens the browser as it does today, and the window shows that it waits for it. Once it ends, the form lists the models.
- **Keep me signed in.** A checkbox at the sign-in, off by default. When it is off, the bridge keeps the plan tokens in memory only, and you sign in on each start of the bridge. The config file remembers the answer. The console still saves the tokens with no question.

## Decisions

| Decision | Reason |
| --- | --- |
| The window fills one form from the setup module, not the picker's questions | A form shows every field at once and changes any of them in any order, which the picker's one question at a time can't. Both read the setup module, so the rules have one copy, with its tests |
| The model and effort fields stay off until the provider is ready | The provider's own list needs its key or its plan's token, and shows only the models that login can use. OpenRouter's list needs no key, but holds models the key may not reach, which would fail only when a run starts |
| A typed key stays in memory until the setup is saved | The model list needs the key before **Save**, and a key that is never saved stays off the disk |
