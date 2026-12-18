# Picker sign-in

How the picker signs in to a plan: the browser sign-in with its keep question, and the plan login's **Sign-in** menu. Part of the [model picker](README.md).

## Browser sign-in

In a [subscription token](../run-modes/subscription-token.md) mode, the picker signs in once you pick the provider, through `io.signIn`, and saves the keep answer through `io.setKeepSignIn`.

The console passes the control layer's `sign-in` and `keep-sign-in` [commands](../bridge-window/control/README.md#calls), waiting for the sign-in's `done`, and `npm run ask` passes `signInToPlan` and `keepPlanSignIn`, as the [sign-in](../bridge-window/control/setup.md#sign-in) describes.

Before each sign-in that opens the browser, the picker asks **Keep me signed in on this computer?**, with **Yes, keep me signed in** and **No, sign in on each start**. It starts on the answer in `keepPlanSignIn` in the [config file](../bridge/settings.md), or on **No** when that is blank.

The answer saves before the sign-in runs, so a sign-in that fails still keeps it.

A provider that is signed in already, with its tokens kept, opens no browser, so the picker signs in, asks nothing, and saves no answer. It still asks while the setting is blank. Ctrl+C at the question stops the pick and signs in to nothing.

A failed sign-in shows the **What now?** menu. The control layer's [sign-in](../bridge-window/control/setup.md#sign-in) has already logged its reason.

## Plan login

A [run mode](../run-modes/providers.md) with a `planLogin` can play on a plan's own login, such as a Claude plan in the Agent SDK, or on the provider's API key. After the provider menu, the picker checks both:

- the plan, with the mode's `planLogin.check()`,
- the key, with the `ready(config)` of the same provider's **API key** mode, so no provider needs its own key check.

The setup view decides which logins are usable, for the picker and the window's [plan login](../bridge-window/page/setup-form.md#plan-login). The plan is usable when its login is ready. **API key** is usable whenever the provider has an API key mode, even with no key, since picking it asks for the [key](menus.md#api-key).

With both usable, the picker shows a **Sign-in** menu with the plan's `label` and **API key**, starting on the plan.

With one usable, it skips the menu, picks that one, and logs the other's reason at the debug level as `sign_in_skipped`. A missing key is then asked for.

With neither, it warns with both reasons and shows the **What now?** menu, as after a failed sign-in.

The picker names the pick in the choice. Each read of the [model list](../bridge-window/control/setup.md#model-lists) for it tells the mode the pick with `planLogin.use()`, the model menu's and then the apply's. Each pick asks again, as the **Run mode** menu does.

A new provider with a plan login of its own adds a `planLogin` to its mode, and the picker needs no change.

## Decisions

| Decision | Reason |
| --- | --- |
| The picker asks before each sign-in that opens the browser, starting on the saved answer | A user who said **No** signs in through the browser on each start anyway, so one more Enter costs little, and an arrow key changes it. A user who said **Yes** rarely sees the browser, or the question |
| A signed-in plan asks too while the setting is blank | A blank setting keeps no tokens on disk, so that sign-in is one whose answer failed to save. Asking then saves the user's own answer, not a `false` they never chose |
| The question starts on **No** | The window's checkbox starts off, and a sign-in kept on a shared computer is the costlier mistake |
| The picker signs in through `io.signIn`, not the mode's `signIn` | The control layer saves the answer, refuses while a run plays, and shows the wait in the status. The picker gets the same rules as the window |
| With one login usable, the picker skips the **Sign-in** menu and logs the other's reason at the debug level | You chose no plan login, so a warning would only be noise |
| **API key** is on the **Sign-in** menu with no key | Picking it asks for the key, as in API key mode, so a user with no key in the file isn't sent to a plan they didn't pick |
