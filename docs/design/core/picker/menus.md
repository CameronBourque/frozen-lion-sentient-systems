# Picker menus

How you pick the run mode, provider, model, and effort in a terminal, and what `npm run ask` plays without one. Part of the [model picker](README.md).

The console walks the picker when the built-in agent has no setup applied once the [saved setup](../bridge-window/launch.md#saved-setup) is tried, as the console's [screens](../bridge-window/console/README.md#screens) say, and from `e`. A [launch with no terminal](../bridge-window/launch.md#without-a-terminal) walks no picker.

- `pickSetup` in `src/control/console/pick-setup.ts` runs the picker and applies its choice with `applySetup`, as the [applied setup](../bridge-window/control/setup.md#applied-setup) describes. A choice that can't play warns with the reasons, and the picker asks again.
- `pickSetup` says whether the choice was applied, the person left, or Ctrl+C was pressed. The console walks it with **Back**, so leaving returns to the **Main menu**, or keeps the setup from `e`. Ctrl+C quits the bridge.
- Under MCP or no connection, and with `--end-turn-only`, the console walks no picker. With MCP, the MCP client plays the turns, as [turn-loop/](../../agents/turn-loop/turn-signal.md) says.

`pickModel` returns a [setup choice](setup-module.md#check), `cancelled` when the user left with **Quit** or **Back**, or `interrupted` on Ctrl+C. The choice has no price, and names the sign-in in a mode with a [plan login](sign-in.md#plan-login).

`pickModel(config, io, options)` in `src/control/console/picker.ts` takes `from`, the choice the pick starts from, which is the saved model by default.

`leave` names the last row of **Run mode** and **What now?**: **Quit** by default, or **Back**, which Esc chooses too. `config.model` stays the file's model, whose prices the list reads.

Esc in each menu after **Run mode** goes back to the last menu that showed, with no row of its own, as [terminal-menus.md](terminal-menus.md#menus-and-questions) says. The menu it goes back to starts on the last choice made there, until a choice in a menu before it:

- **Skipped.** A menu the picker skipped, such as **Provider** with one ready provider, is passed, so Esc goes back to the menu before it.
- **Sign-in.** Esc in the keep question, or in the first menu after a sign-in, goes back to the menu before the sign-in, since the sign-in has already run.
- **Pick another run mode.** After a failure, this row asks **Run mode** again as Esc does, starting on the mode last chosen.

In a terminal, `pickModel` walks the [setup view](../bridge-window/control/views.md#setup-view)'s fields in their order, and asks each one that shows. The view decides what each menu offers and why a choice is off, from the [setup module](setup-module.md)'s options.

The picker reads the options again before each menu, since a sign-in or a key may change them. Each menu starts on `from`:

1. **Run mode**, from `RUN_MODES` in `src/model/run-modes.ts`, as [run-modes/run-mode-menu.md](../run-modes/run-mode-menu.md) describes.
2. **Provider**, from the providers the view shows for the run mode. With only one, the picker skips this menu, unless it needs a sign-in or a [key](#api-key).
3. **Sign-in**, in a mode with a [plan login](sign-in.md#plan-login).
4. The [API key](#api-key) question, for a provider whose key is missing.
5. The [keep question and browser sign-in](sign-in.md#browser-sign-in), for a provider that signs in through the browser.
6. **Model**, from the provider's list, by name, ID, and price. Any other mode shows no price and leaves it unset.
7. **Effort**, from the levels the model supports, with `provider-default` first. `src/model/model-facts.ts` reads them from OpenRouter's list:
   - every level for a model OpenRouter doesn't list,
   - only `provider-default` for a model without reasoning,
   - `provider-default` and the model's levels, when OpenRouter lists them, with the level that `provider-default` means, such as `provider-default (high)`,
   - otherwise every level, but `none` only when reasoning can be turned off.

   A model list that gives each model its efforts, as the [Agent SDK](../run-modes/anthropic-agent-sdk-runner.md#models) does, takes the place of OpenRouter's list for that model.

The model menu lists the provider's models from its own API, as [model-client.md](../bridge/model-client.md#model-lists) describes. It keeps only the models that OpenRouter lists with `tools`, and every model whose list gives its efforts, since only a mode that plays them gives them.

That drops speech, image, embedding, and realtime models, which OpenRouter lists without tools or not at all. When OpenRouter's list can't be read and there is no cache, the menu lists every model, with a warning.

Once a new pick is applied, the bridge saves it and its run mode to `model` in the config file through the [settings store](../bridge/settings.md#settings-store), which keeps the file's comments. A saved model that you keep isn't written again. Ctrl+C in a menu exits the bridge.

When the list fails, the picker logs a warning and asks what to do: enter another key when the list played on the API key, pick another provider, or try again when only one can play, pick another run mode, use `from`, or leave.

**Enter another key** asks for the key of the same provider and sign-in, with no **Provider** or **Sign-in** menu, and reads the list again.

The first row is never `from`, and `from` is a row only when it can play in its own [run mode](../run-modes/run-mode-menu.md), which the row names.

Without a terminal, `npm run ask` calls the saved model in its saved run mode, `model.mode`, and never in another.

`savedModelWarning` gives the reason it can't: no model is picked, the provider has no such mode, or the mode's `ready` fails, such as no API key or no saved plan token. The script then exits with code 1.

A signed-out plan can't sign in without a terminal, because the sign-in asks in the browser and the script has no one to ask. A saved plan token counts as ready, so a token that fails to refresh fails on the call.

A Claude plan's login isn't checked without a terminal, since `planLogin.check()` runs only in the picker, so a missing login fails on the call.

## API key

A provider with no API key asks for one once it is picked, in API key mode or on the [Sign-in](sign-in.md#plan-login) menu's **API key** row: **Paste the API key for openai**. The [text question](terminal-menus.md#menus-and-questions) masks what you type, and takes a paste.

- **Held.** `io.setApiKey` holds the key. The console passes the control layer's `setApiKey`, which keeps it in the config in memory until a saved setup writes it to the config file, as the [API key](../bridge-window/control/setup.md#api-key) says. `npm run ask` holds it for the run only.
- **Refused.** A key the control layer refuses, such as a blank one, asks again with the reason.
- **Esc.** Esc goes back to the menu before the question: **Sign-in** when it showed, or else **Provider**.

## Decisions

| Decision | Reason |
| --- | --- |
| You pick the model, with no model table in the repo | Models change faster than releases. The providers' own lists are current, and no one has to keep a table up to date |
| The model menu keeps the models OpenRouter lists with tools | The providers' lists say nothing about tools, or mix in speech, image, and embedding models. A brand-new model shows once OpenRouter lists it, usually the same day |
| The picker asks only when no setup is applied, and from `e`, not at each launch | The saved setup spends nothing until **Start**, so asking at each launch costs keys and guards nothing. The header names the model, so the saved choice isn't hidden, and `e` changes it, as in the window |
| The picker returns a choice with no price, and applying it gives the price | One path checks and prices a choice for the console, the window, and `npm run ask`, so a price can't come from a list that changed after the menu |
| Without a terminal, `npm run ask` calls the saved model only in its saved run mode, or not at all | A plan model on a paid API key has no price, so the cost would read as nothing. A script that runs it has no one to see the switch |
| The bridge applies no saved model without a terminal, except for the window | A launch with no terminal needs `--end-turn-only`, which calls no model, as [launch.md](../bridge-window/launch.md#decisions) says. The window applies it, since nothing plays until its user presses **Start** |
| Esc goes back one menu, past the keep question and a sign-in that has run | A wrong pick of provider or model is one key to undo, at launch and from `e`. Going back into the keep question would ask about a sign-in that has already opened the browser |
| After a failed list, the user chooses the saved model, and Enter never does | The saved model may cost more than the user meant to spend. A switch the user didn't see could run it for a whole game |
| A provider with no key asks for it, with no mark for a missing key in the menu | The question says the key is missing, as the window's empty key field does. A key typed once is saved with the setup, so the user never edits the config file to start |
| **Enter another key** comes first after a list that played on the key | The list is the request that tests the key, so a refused key is its likeliest failure. The row spends nothing until the new key lists |
| The effort menu offers only the model's own levels | The SDK swaps an unsupported level for another without asking, so a pick of `minimal` can run at `low`. OpenRouter lists each model's levels |
