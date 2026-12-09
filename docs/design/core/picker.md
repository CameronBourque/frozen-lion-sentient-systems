# Model picker

How you pick the run mode, provider, model, and effort when the bridge starts, and where the model's price comes from. Part of the [model client](model-client.md).

## Menus

When the bridge starts, `setUpAtLaunch` in `src/control/setup-at-launch.ts` sets up the agents by its flags:

- In a terminal, `pickSetup` in `src/control/console/pick-setup.ts` runs the picker and applies its choice with `applySetup`, as the [applied setup](bridge-window/setup.md#applied-setup) describes. A choice that can't play warns with the reasons, and the picker asks again.
- `pickSetup` says whether the choice was applied, the person left, or Ctrl+C was pressed. At launch, the last two quit the bridge.
- Without a terminal, it applies the saved model in its own run mode, or logs why the saved model can't play.
- With `--mcp`, `--end-turn-only`, or `--window`, it runs no picker. With `--mcp`, the MCP client plays the turns, as [turn-loop/](../agents/turn-loop/turn-signal.md) says.

`pickModel` returns a [setup choice](setup-module.md#check), `cancelled` when the user left with **Quit** or **Back**, or `interrupted` on Ctrl+C. The choice has no price, and names the sign-in in a mode with a [plan login](#plan-login).

`pickModel(config, io, options)` in `src/model/picker.ts` takes `from`, the choice the pick starts from, which is the saved model by default.

`leave` names the last row of **Run mode** and **What now?**: **Quit** by default, or **Back**, which Esc chooses too. `config.model` stays the file's model, whose prices the list reads.

In a terminal, `pickModel` first asks for the **Run mode**, starting on `from`'s mode, from `RUN_MODES` in `src/model/providers/provider.ts`, as [run-modes.md](run-modes.md#picker) describes. It reads each menu's rows from the [setup module](setup-module.md). Then it asks these menus, each starting on `from`:

1. **Provider**, from the providers that can play in the run mode. With only one, the picker skips this menu, unless it needs a sign-in.
2. **Model**, from the provider's list, by name, ID, and price. Any other mode shows no price and leaves it unset.
3. **Effort**, from the levels the model supports, with `provider-default` first. `effortsFor` in `src/model/model-facts.ts` reads them from OpenRouter's list:
   - every level for a model OpenRouter doesn't list,
   - only `provider-default` for a model without reasoning,
   - `provider-default` and the model's levels, when OpenRouter lists them, with the level that `provider-default` means, such as `provider-default (high)`,
   - otherwise every level, but `none` only when reasoning can be turned off.

   A model list that gives each model its efforts, as the [Agent SDK](anthropic-agent-sdk-runner.md#models) does, takes the place of OpenRouter's list for that model.

The model menu lists the provider's models from its own API, as [model-client.md](model-client.md#model-lists) describes. It keeps only the models that OpenRouter lists with `tools`, and every model whose list gives its efforts, since only a mode that plays them gives them.

That drops speech, image, embedding, and realtime models, which OpenRouter lists without tools or not at all. When OpenRouter's list can't be read and there is no cache, the menu lists every model, with a warning.

Once a new pick is applied, the bridge saves it and its run mode to `model` in the config file with `saveModel`, which keeps the file's comments. A saved model that you keep isn't written again. At launch, Ctrl+C in a menu exits the bridge.

When the list fails, the picker logs a warning and asks what to do: pick another provider, or try again when only one can play, pick another run mode, use `from`, or leave.

The first row is never `from`, and `from` is a row only when it can play in its own [run mode](run-modes.md#picker), which the row names.

`askMenu` in `src/model/menu.ts` draws a menu that the arrow keys and Enter answer. It reads them with `readKeys`, which the [console](bridge-window/console.md)'s keys share. Page Up, Page Down, Home, and End jump. A list longer than 5 rows scrolls in a window, with a marker when there are more rows above or below.

A menu with a **Back** row, such as the console's [Limits menu](bridge-window/console.md#limits-menu), names it as its back row, and Esc chooses it. The picker's menus have none, so Esc does nothing there.

`askText` beside it asks for a line of text, such as a limit's value, with the question above the typed text and an optional warning above the question.

A key types its text when that is one printable character, and Backspace removes the last one. Enter answers, Esc goes back, and Ctrl+C cancels, as in a menu. It holds the console's other lines as a menu does.

Each key press draws the menu over the last drawing. A line wider than the terminal wraps onto more rows, such as a model with its price in a narrow panel, so the menu counts the rows each line fills at the terminal's width.

While a menu asks, it holds the console's other lines, as [held output](bridge-window/console.md#held-output) says.

### Raw mode

`readKeys` turns the terminal's raw mode on the first time anything reads keys, and leaves it on, with stdin reading, until `closeKeys`. Each reader only adds and removes its listener on stdin.

- **Ctrl+C.** Raw mode makes Ctrl+C a key, not a signal. A reader takes it as a cancel. When no reader listens, such as during a start's resync, the terminal passes it to its `interrupt`, which `processTerminal` takes. The bridge's `interrupt` stops the run and exits, as the [console](bridge-window/console.md#status-line-and-keys) says.
- **Exit.** The bridge calls `closeKeys` on exit, so the terminal gets its mode back. `scripts/ask.ts` calls it once the picker ends, so the process exits by itself.

Without a terminal, the bridge plays the saved model in its saved run mode, `model.mode`, and never in another. `savedModelWarning` gives the reason it can't: no model is picked, the provider has no such mode, or the mode's `ready` fails, such as no API key or no saved plan token.

When the saved model can't play, the bridge logs `agents_off` with that reason, keeps running, and plays no turns.

A signed-out plan can't sign in without a terminal, because the sign-in asks in the browser and the bridge has no one to ask. A saved plan token counts as ready, so a token that fails to refresh fails on the first turn.

A Claude plan's login isn't checked without a terminal, since `planLogin.check()` runs only in the picker, so a missing login fails on the first turn.

## Model facts

`cachedFacts` and `priceFor` in `src/model/model-facts.ts` look up facts about each model, such as its price, in OpenRouter's public model list, while the picker lists the models. It gives each provider's own price.

OpenRouter names a model `anthropic/claude-opus-5.5` where Anthropic's API says `claude-opus-5-5`, so the lookup counts a dot and a dash as the same.

It also finds a model whose ID ends in a release date, which Anthropic uses for older models, by its ID without the date. It skips variants such as `:batch`.

The bridge keeps the facts in `cache/models.json` in the config file's folder, and fetches it again once the copy is a day old. When the fetch fails, an older copy still serves.

Applying a choice gives the model the list's price, unless you saved a price for the same model. When the file can't be read, or has no price for the model, the apply warns and the price stays unset.

## Plan login

A [run mode](run-modes.md#providers) with a `planLogin` can play on a plan's own login, such as a Claude plan in the Agent SDK, or on the provider's API key. After the provider menu, `chooseSignIn` in `src/model/picker.ts` checks both:

- the plan, with the mode's `planLogin.check()`,
- the key, with the `ready(config)` of the same provider's **API key** mode, so no provider needs its own key check.

With both ready, the picker shows a **Sign-in** menu with the plan's `label` and **API key**, starting on the plan.

With one ready, it skips the menu, picks that one, and logs the other's reason at the debug level as `sign_in_skipped`. You chose no plan login, or set no key, so a warning would only be noise.

With neither, it warns with both reasons and shows the **What now?** menu, as after a failed sign-in. It then tells the mode the pick with `planLogin.use()`, and names it in the choice, so applying the choice tells the mode again. Each pick asks again, as the **Run mode** menu does.

A new provider with a plan login of its own adds a `planLogin` to its mode, and the picker needs no change.

## Decisions

| Decision | Reason |
| --- | --- |
| Raw mode stays on for the session, not one read | Turning raw mode off and on around each key left the Windows console echoing the keys after a few presses,. No reader got a key again, and Ctrl+C no longer stopped the bridge. A probe that kept raw mode on read every key |
| Esc chooses a menu's **Back** row, and Ctrl+C still cancels | In the console, Ctrl+C stops the run and exits, so a menu opened during a run can't use it to go back. A menu without **Back** ignores Esc, so a stray Esc never closes the picker |
| You pick the model, with no model table in the repo | Models change faster than releases. The providers' own lists are current, and no one has to keep a table up to date |
| The model menu keeps the models OpenRouter lists with tools | The providers' lists say nothing about tools, or mix in speech, image, and embedding models. A brand-new model shows once OpenRouter lists it, usually the same day |
| The picker asks at each launch in a terminal, from the saved choice | Enter at each menu keeps the model, and a new model is a few keys away. A choice made once and hidden in the file is easy to forget |
| A long menu scrolls in a window of 5 rows, not pages | The newest models come first and the menu starts on the saved choice, so most picks need little scrolling. 10 rows didn't fit VS Code's default terminal panel |
| The menu uses `node:readline`, with no prompt package | Raw mode and keypress events are in Node. The menu is short, and its logic is tested without a terminal |
| Model facts come from OpenRouter's public model list | No library or provider API gives a price. Its prices match the providers' own, it needs no key, and it also lists each model's tool support and effort levels |
| The model facts are cached for a day | The list is about a megabyte, and prices change rarely. Without the cache, every start in a terminal waits for it |
| Each price the user saved for the same model wins over the list, and an unset one takes the list's | The user may have entered it, such as a discount the list doesn't know. A price saved before the cache prices existed gains them |
| The picker returns a choice with no price, and applying it gives the price | One path checks and prices a choice for the console, the window, and `npm run ask`, so a price can't come from a list that changed after the menu |
| Picking another model replaces the price | The price belonged to the old model, and a stale price gives a wrong cost |
| Without a terminal, the saved model plays only in its saved run mode, or not at all | A plan model on a paid API key has no price, so the cost limits never count a dollar. A run started from a script has no one to see the switch |
| Without a terminal, a model that can't play leaves the bridge running with agents off | A run started from a script or a scheduled task logs why, as a missing runner does, and the game still connects |
| After a failed list, the user chooses the saved model, and Enter never does | The saved model may cost more than the user meant to spend. A switch the user didn't see could run it for a whole game |
| The effort menu offers only the model's own levels | The SDK swaps an unsupported level for another without asking, so a pick of `minimal` can run at `low`. OpenRouter lists each model's levels |
