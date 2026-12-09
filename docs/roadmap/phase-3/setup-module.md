# Setup module

Split the picker's rules from its menus, so the console's menus and the window's form read the same options and checks. Part of [phase 3](README.md).

## Tasks

Each task moves its rules out of `src/model/picker.ts` and makes `pickModel` call them, with the same menus, order, fallbacks, and **What now?** menu as today, since lint fails an export that only tests import.

1. **Options.** Add `setupOptions(config, providers)` in `src/model/setup.ts`. It reads no model list and checks no plan login, so it answers at once.

   It returns the run modes, each with its providers. Each provider has whether it is ready, the reason when it isn't, and its sign-in label when it signs in through the browser.

   Add `signInOptions(config, providers, mode, provider)`, which lists the plan login and the API key for one provider's mode, each ready or with its reason.

   Checking the plan can open an Agent SDK session, so it checks only the chosen provider. Commit: `refactor(core): list the setup options apart from the picker`.
2. **Models.** Add `modelOptions(config, mode, provider, facts)`, which fetches the provider's model list once the provider is ready, and refuses with the reason while it isn't.

   Each model has its label, its price in API key mode, and its efforts with the level that `provider-default` means, as `pickFromList` works them out today. Commit: `refactor(core): list a provider's models apart from the picker`.
3. **Check.** Add `SetupChoice`, with the run mode, the provider, the sign-in choice, the model, and the effort. Add `checkSetup(config, choice, models)`, which returns the reason for each field that can't play and does no fetch.

   Without `models`, it skips the check that the model is listed. Make `savedModelWarning` call it. Commit: `refactor(core): check a whole setup choice`.

## Done when

The picker's tests pass unchanged. New tests cover `setupOptions` for each run mode, with a provider that has no key and one that needs a sign-in, and `signInOptions` with the plan and the key each ready or not.

Tests also cover `modelOptions` for a ready provider, a provider that isn't ready, and a failed list, and `checkSetup` for each field, with a saved model that is gone.

## Record

- [design/core/setup-module.md](../../design/core/setup-module.md): each call, and `checkSetup`.
- [design/core/picker.md](../../design/core/picker.md): the picker as one dialogue over the setup module.
- [design/core/bridge-window/setup.md](../../design/core/bridge-window/setup.md): the window reads `setupOptions`, `signInOptions`, and `modelOptions` for its form, in place of answering the picker's questions.
- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls): drop `answer` and the picker question events.
