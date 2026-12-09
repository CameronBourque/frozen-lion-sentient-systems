# Setup module

Split the picker's rules from its menus, so the console's menus and the window's form read the same options and checks. Part of [phase 3](README.md).

## Tasks

1. **Options.** Add `setupOptions(config)` in `src/model/setup.ts`.

   It returns the run modes, each provider with whether it is ready and why not, and each model with its price and efforts, as `pickModel` in `src/model/picker.ts` works them out today.

   Commit: `refactor(core): list the setup options apart from the picker`.
2. **Check.** Add `checkSetup(config, choice)`, which checks a whole choice of run mode, provider, model, and effort, and returns the reason for each field that can't play. Commit: `refactor(core): check a whole setup choice`.
3. **Picker.** Make `pickModel` walk `setupOptions` and `checkSetup`, with the same menus, order, fallbacks, and **What now?** menu as today. Commit: `refactor(core): walk the setup options in the picker`.

## Done when

The picker's tests pass unchanged, and new tests cover `setupOptions` and `checkSetup` for each run mode, with a provider that has no key and a saved model that is gone.

## Record

- [design/core/picker.md](../../design/core/picker.md): the setup module, and the picker as one dialogue over it.
