# Setup module

Split the picker's rules from its menus, so the console's menus and the window's form read the same options and checks. Part of [phase 3](README.md).

## Tasks

1. **Options.** Add `setupOptions(config, providers)` in `src/model/setup.ts`. It reads no model list.

   It returns the run modes, each with whether a provider has it. For each mode, it lists the providers with whether each one is ready, the reason when it isn't, and its sign-in label. For a mode with a plan login, it lists the sign-in choices, each ready or with its reason.

   Commit: `refactor(core): list the setup options apart from the picker`.
2. **Models.** Add `modelOptions(config, mode, provider, facts)`, which fetches the provider's model list once the provider is ready, and refuses with the reason while it isn't.

   Each model has its label, its price in API key mode, and its efforts with the level that `provider-default` means, as `pickFromList` in `src/model/picker.ts` works them out today. Commit: `refactor(core): list a provider's models apart from the picker`.
3. **Check.** Add `SetupChoice`, with the run mode, the provider, the sign-in choice, the model, and the effort. Add `checkSetup(config, choice, models)`, which returns the reason for each field that can't play and does no fetch.

   Without `models`, it skips the check that the model is listed. Make `savedModelWarning` call it. Commit: `refactor(core): check a whole setup choice`.
4. **Picker.** Make `pickModel` walk `setupOptions`, `modelOptions`, and `checkSetup`, with the same menus, order, fallbacks, and **What now?** menu as today. Commit: `refactor(core): walk the setup options in the picker`.

## Done when

The picker's tests pass unchanged. New tests cover `setupOptions` for each run mode, with a provider that has no key and one that needs a sign-in.

Tests also cover `modelOptions` for a ready provider, a provider that isn't ready, and a failed list, and `checkSetup` for each field, with a saved model that is gone.

## Record

- [design/core/picker.md](../../design/core/picker.md): the setup module, and the picker as one dialogue over it.
- [design/core/bridge-window/setup.md](../../design/core/bridge-window/setup.md): the window reads `setupOptions` and `modelOptions` for its form, in place of answering the picker's questions.
- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls): drop `answer` and the picker question events.
