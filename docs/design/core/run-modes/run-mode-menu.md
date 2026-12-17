# Run mode menu

How the picker asks for the run mode, and the menus that follow it in each mode. Part of [run modes](README.md).

The [picker](../picker/README.md) starts with a **Run mode** menu that lists every run mode and a row to leave, starting on the mode of the choice the pick starts from: the applied setup's, or the saved model's. One run uses one mode.

In the console, the row is **Back**, which returns to the **Main menu** or keeps the setup from `e`, as the picker's [menus](../picker/menus.md) say. In `npm run ask`, it is **Quit**, which exits as Ctrl+C does. Neither saves anything.

A picked model is saved with its run mode, in `model.mode` in the [config file](../bridge/settings.md). After a failed list, **Use** runs the saved model in that mode, not the one that failed, and the row names it.

The picker finds a mode's providers in these passes over `providers`:

1. The providers that have the mode in `modes`. With none, the mode's row reads `(not available yet)`, and choosing it warns and shows the menu again.
2. Of those, the providers whose `ready` passes, or whose mode has `signIn`, since picking one signs in. In API key mode, every one of them, since picking one with no key asks for it. With none, the picker warns with the reason, such as no saved plan token, and shows the **Run mode** menu again.

The menus after it depend on the mode:

- **API key.** Provider, the [key](../picker/menus.md#api-key) when the provider has none, then model and effort.
- **Subscription token.** Provider, then the [sign-in](../picker/sign-in.md#browser-sign-in), then model and effort from the provider's own list. A signed-out provider's row shows its sign-in label, such as "Continue with ChatGPT". A failed sign-in warns with its reason and shows the **What now?** menu.
- **Agent SDK.** Provider, a login check, the [sign-in](anthropic-agent-sdk-runner.md#sign-in) menu when there is both a key and a login, then model and effort from the SDK's list.

A provider menu with one provider is skipped, unless that provider needs a sign-in or a key, so neither the browser nor the key question comes before the user picks its row.

When the sign-in or the model list fails, the **What now?** menu offers **Pick another run mode**, which goes back to the **Run mode** menu, beside **Pick another provider**, which stays in the same mode. After a list that played on the API key, it offers **Enter another key** first.

The exe always runs in a console, so the picker has a terminal to ask in. Without one, such as when another program pipes the bridge's input, the bridge plays the saved model in its saved mode or not at all, as [picker/menus.md](../picker/menus.md) says.

## Decisions

| Decision | Reason |
| --- | --- |
| The run modes in one menu, before the provider | Users choose how they pay before what they run. The modes have different sign-ins, and a provider can be in more than one |
| API key mode lists every provider, and one with no key asks for it | The key is all the mode needs, and the console takes it as the window's key field does, so no one edits the config file to start |
| A mode with no ready provider stays in the menu, marked not available | Each mode's step turns it on with one entry in a provider's `modes`. Users see what is coming instead of a menu that changes shape |
| The menu starts on the mode of the pick's starting choice, and the mode is saved only with the model | Enter through every menu keeps the setup. How to pay is still asked each run, and the exe always has a console to ask in. A run mode for each subagent waits for the [bridge GUI](../../../roadmap/phase-3/README.md) |
| **Use** runs the saved model in the run mode it was picked in | A model picked on a plan may not be on the API, and the API key may not work. Running it in the failed mode spent a 401 on a model that only the plan could run |
