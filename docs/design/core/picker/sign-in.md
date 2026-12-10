# Picker sign-in

How the picker signs in to a plan: the plan login's **Sign-in** menu. Part of the [model picker](README.md).

## Plan login

A [run mode](../run-modes/providers.md) with a `planLogin` can play on a plan's own login, such as a Claude plan in the Agent SDK, or on the provider's API key. After the provider menu, `chooseSignIn` in `src/model/picker.ts` checks both:

- the plan, with the mode's `planLogin.check()`,
- the key, with the `ready(config)` of the same provider's **API key** mode, so no provider needs its own key check.

With both ready, the picker shows a **Sign-in** menu with the plan's `label` and **API key**, starting on the plan.

With one ready, it skips the menu, picks that one, and logs the other's reason at the debug level as `sign_in_skipped`.

With neither, it warns with both reasons and shows the **What now?** menu, as after a failed sign-in. It then tells the mode the pick with `planLogin.use()`, and names it in the choice, so applying the choice tells the mode again. Each pick asks again, as the **Run mode** menu does.

A new provider with a plan login of its own adds a `planLogin` to its mode, and the picker needs no change.

## Decisions

| Decision | Reason |
| --- | --- |
| With one login ready, the picker skips the **Sign-in** menu and logs the other's reason at the debug level | You chose no plan login, or set no key, so a warning would only be noise |
