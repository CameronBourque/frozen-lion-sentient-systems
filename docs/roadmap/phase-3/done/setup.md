# Phase 3: setup steps

The finished steps of [phase 3](../README.md) that set up the agents apart from a run. The step table's `#` column sets their order.

## Setup module

Pull request: refactor(core): split the picker's rules from its menus.

It moved the picker's rules into `src/model/setup.ts`, apart from its menus, so the console's picker and the window's form read one copy.

`setupOptions` lists the run modes and providers with no I/O. `signInOptions` checks one provider's plan login. `modelOptions` lists a ready provider's models with their prices and efforts, and `checkSetup` names each field of a choice that can't play.

- The calls and their decisions are in [design/core/picker/setup-module.md](../../../design/core/picker/setup-module.md). The picker reads its menus from them, as [design/core/picker/menus.md](../../../design/core/picker/menus.md) says, and the window's form will, as [design/core/bridge-window/control/setup.md](../../../design/core/bridge-window/control/setup.md) says.
- The picker's tests passed with their expectations unchanged. Their ChatGPT plan fake became ready after a sign-in that works, as the real token store does, since `modelOptions` refuses a provider that isn't ready.
- New tests cover `setupOptions` for each run mode, `signInOptions` with the plan and the key each ready or not, `modelOptions` for a ready provider, one that isn't ready, and a failed list, and `checkSetup` for each field, with a saved model that is gone.
- The step found that a plan check opens an Agent SDK session, so `setupOptions` checks no plan login, and that a model list needs the provider's key or token, so the window holds a typed key in memory before **Save**. Both changed the window steps.

## Setup command

Pull request: feat(core): set up the model apart from starting a run.

It made setup its own command. `applySetup` checks a choice against the provider's list, takes its price, and saves it only when asked. A start plays only the applied setup, and refuses with "No setup is applied" otherwise, so the `setup` phase is gone.

The picker runs at launch before the start, and the console's `e` key walks it again between runs, from the applied setup.

- `applySetup`, the setup state, and the applied setup are in [design/core/bridge-window/control/setup.md](../../../design/core/bridge-window/control/setup.md#applied-setup), and the phases and the `start` refusal in [design/core/bridge-window/control/actions.md](../../../design/core/bridge-window/control/actions.md).
- A start that plays the applied setup, with no question after a stop, is in [design/core/bridge-window/control/runs.md](../../../design/core/bridge-window/control/runs.md).
- The setup at launch, the choice the picker starts from, **Back**, and Ctrl+C apart from leaving are in [design/core/picker/menus.md](../../../design/core/picker/menus.md). The **Run mode** menu starts on the setup's mode, as [design/core/run-modes/run-mode-menu.md](../../../design/core/run-modes/run-mode-menu.md) says.
- The `e` key, "checking setup", and the status lines that print when the model, the phase, or the keys change are in [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys).
- Tests cover a start with no setup and its reason in `actions`, a setup refused while a run plays, a setup saved and not saved, and each way a pick through `e` ends.
- On 2026-12-09, in a running game on a subscription token, `e` between two runs switched gpt-6.2-sol to gpt-6.1-terra. The second run's model calls named gpt-6.1-terra, and the config file saved it. **Back** kept the setup, and Ctrl+C in the picker exited.
- A second run on turn 1 sets the first run's memory aside, since the memory store reads any memory on turn 1 as another game's until phase 4's checkpoint IDs.

## No start at launch

Pull request: feat(core): wait for Start after setup.

It made the bridge connect to the game before its setup in every front end, and play nothing until the user presses **Start**. `launch` in `src/control/launch.ts` holds the launch order that `main.ts` held, so tests now cover it.

- The launch order, which launch starts a run at once, and why `startAtLaunch` stays until the launch flags step are in [design/core/bridge-window/launch.md](../../../design/core/bridge-window/launch.md). The console's "Without a terminal" section moved there with them.
- The console prints its status lines as the key reader starts, since a run that waits idle changes nothing that would print them, as [design/core/bridge-window/console/keys.md](../../../design/core/bridge-window/console/keys.md#status-line-and-keys) says.
- Tests cover each front end's launch steps, the console waiting for **Start**, `--end-turn-only` starting at once with keys or not, the window waiting even with `--end-turn-only`, and leaving the picker.
- On 2026-12-09, in a running game on a subscription token, the console connected while the picker asked, then showed `idle` on turn 1 with `[s] Start` and played nothing. With a turn count of 1, `s` played turn 1 and went `idle` with the bridge open.
- With `--end-turn-only`, a run started with no key before the tuner connected. It waited for the game, and the connect's resync started turn 2.

## Keep me signed in

Pull request: feat(core): ask before keeping a ChatGPT sign-in.

It made the ChatGPT sign-in a setup action that both front ends call, and it asks whether to keep the plan's tokens on disk before each sign-in that opens the browser. Without that answer, the tokens stay in memory, and you sign in on each start.

- `keepPlanSignIn` and why it has a blank value are in [design/core/bridge/settings.md](../../../design/core/bridge/settings.md). The tokens kept in memory, and the start that removes tokens that aren't kept, are in [design/core/run-modes/subscription-token.md](../../../design/core/run-modes/subscription-token.md).
- `signIn`, `signInToPlan`, the status's `signIn`, and the checkbox are in [design/core/bridge-window/control/setup.md](../../../design/core/bridge-window/control/setup.md#sign-in), and the `sign-in` action in [design/core/bridge-window/control/actions.md](../../../design/core/bridge-window/control/actions.md).
- The question in the console's picker is in [design/core/picker/sign-in.md](../../../design/core/picker/sign-in.md#browser-sign-in), and `run({ keep })` in [design/core/run-modes/providers.md](../../../design/core/run-modes/providers.md).
- The step found that the picker's question had to come back, so a user who answered can change the answer from the console. It asks before each sign-in that opens the browser, starting on the saved answer.
- Tests cover each value of `keepPlanSignIn`, a sign-in and a refresh that save no tokens, a start that removes saved tokens, a change from `true` to `false`, the `sign-in` action's refusals, and the question, the saved answer, and Ctrl+C in the picker.
- On 2026-12-09, with `npm run dev` and a ChatGPT plan, the first sign-in asked the question, starting on **No**. After **No**, `auth/openai.json` held the host ID, the client ID, and the ID token but no `tokens`, and the next start opened the browser again.
- On the same day, **Yes** saved `keepPlanSignIn: true` and wrote `tokens` to the file. The next start skipped the provider menu, the question, and the browser, and went to the model menu.
- The step split `design/core/picker.md` and `design/core/run-modes.md` into folders, since each was near the length limit.
