# Picker menus

How you pick the run mode, provider, model, and effort in a terminal, and what plays without one. Part of the [model picker](README.md).

When the bridge starts, `setUpAtLaunch` in `src/control/setup-at-launch.ts` sets up the built-in agent by the [connection](../bridge-window/control/session.md#connection) and the flags:

- In a terminal, `pickSetup` in `src/control/console/pick-setup.ts` runs the picker and applies its choice with `applySetup`, as the [applied setup](../bridge-window/control/setup.md#applied-setup) describes. A choice that can't play warns with the reasons, and the picker asks again.
- `pickSetup` says whether the choice was applied, the person left, or Ctrl+C was pressed. At launch, the last two quit the bridge.
- Without a terminal, it applies the saved model in its own run mode, or logs why the saved model can't play.
- With the MCP connection, with no connection, or with `--end-turn-only`, it runs no picker. With MCP, the MCP client plays the turns, as [turn-loop/](../../agents/turn-loop/turn-signal.md) says. With no connection, as the window launches, the window applies its own setups.

`pickModel` returns a [setup choice](setup-module.md#check), `cancelled` when the user left with **Quit** or **Back**, or `interrupted` on Ctrl+C. The choice has no price, and names the sign-in in a mode with a [plan login](sign-in.md#plan-login).

`pickModel(config, io, options)` in `src/model/picker.ts` takes `from`, the choice the pick starts from, which is the saved model by default.

`leave` names the last row of **Run mode** and **What now?**: **Quit** by default, or **Back**, which Esc chooses too. `config.model` stays the file's model, whose prices the list reads.

In a terminal, `pickModel` first asks for the **Run mode**, starting on `from`'s mode, from `RUN_MODES` in `src/model/providers/provider.ts`, as [run-modes/run-mode-menu.md](../run-modes/run-mode-menu.md) describes. It reads each menu's rows from the [setup module](setup-module.md). Then it asks these menus, each starting on `from`:

1. **Provider**, from the providers that can play in the run mode. With only one, the picker skips this menu, unless it needs a sign-in.
2. **Model**, from the provider's list, by name, ID, and price. Any other mode shows no price and leaves it unset.
3. **Effort**, from the levels the model supports, with `provider-default` first. `effortsFor` in `src/model/model-facts.ts` reads them from OpenRouter's list:
   - every level for a model OpenRouter doesn't list,
   - only `provider-default` for a model without reasoning,
   - `provider-default` and the model's levels, when OpenRouter lists them, with the level that `provider-default` means, such as `provider-default (high)`,
   - otherwise every level, but `none` only when reasoning can be turned off.

   A model list that gives each model its efforts, as the [Agent SDK](../run-modes/anthropic-agent-sdk-runner.md#models) does, takes the place of OpenRouter's list for that model.

The model menu lists the provider's models from its own API, as [model-client.md](../model-client.md#model-lists) describes. It keeps only the models that OpenRouter lists with `tools`, and every model whose list gives its efforts, since only a mode that plays them gives them.

That drops speech, image, embedding, and realtime models, which OpenRouter lists without tools or not at all. When OpenRouter's list can't be read and there is no cache, the menu lists every model, with a warning.

Once a new pick is applied, the bridge saves it and its run mode to `model` in the config file with `saveModel`, which keeps the file's comments. A saved model that you keep isn't written again. Ctrl+C in a menu exits the bridge.

When the list fails, the picker logs a warning and asks what to do: pick another provider, or try again when only one can play, pick another run mode, use `from`, or leave.

The first row is never `from`, and `from` is a row only when it can play in its own [run mode](../run-modes/run-mode-menu.md), which the row names.

Without a terminal, the bridge plays the saved model in its saved run mode, `model.mode`, and never in another. `savedModelWarning` gives the reason it can't: no model is picked, the provider has no such mode, or the mode's `ready` fails, such as no API key or no saved plan token.

When the saved model can't play, the bridge logs `agents_off` with that reason, keeps running, and plays no turns.

A signed-out plan can't sign in without a terminal, because the sign-in asks in the browser and the bridge has no one to ask. A saved plan token counts as ready, so a token that fails to refresh fails on the first turn.

A Claude plan's login isn't checked without a terminal, since `planLogin.check()` runs only in the picker, so a missing login fails on the first turn.

## Decisions

| Decision | Reason |
| --- | --- |
| You pick the model, with no model table in the repo | Models change faster than releases. The providers' own lists are current, and no one has to keep a table up to date |
| The model menu keeps the models OpenRouter lists with tools | The providers' lists say nothing about tools, or mix in speech, image, and embedding models. A brand-new model shows once OpenRouter lists it, usually the same day |
| The picker asks at each launch in a terminal, from the saved choice | Enter at each menu keeps the model, and a new model is a few keys away. A choice made once and hidden in the file is easy to forget |
| The picker returns a choice with no price, and applying it gives the price | One path checks and prices a choice for the console, the window, and `npm run ask`, so a price can't come from a list that changed after the menu |
| Without a terminal, the saved model plays only in its saved run mode, or not at all | A plan model on a paid API key has no price, so the cost limits never count a dollar. A run started from a script has no one to see the switch |
| Without a terminal, a model that can't play leaves the bridge running with agents off | A run started from a script or a scheduled task logs why, as a missing runner does, and the game still connects |
| After a failed list, the user chooses the saved model, and Enter never does | The saved model may cost more than the user meant to spend. A switch the user didn't see could run it for a whole game |
| The effort menu offers only the model's own levels | The SDK swaps an unsupported level for another without asking, so a pick of `minimal` can run at `low`. OpenRouter lists each model's levels |
