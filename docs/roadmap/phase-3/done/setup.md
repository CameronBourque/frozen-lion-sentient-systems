# Phase 3: setup steps

The finished steps of [phase 3](../README.md) that set up the agents apart from a run. The step table's `#` column sets their order.

## Setup module

Pull request: refactor(core): split the picker's rules from its menus.

It moved the picker's rules into `src/model/setup.ts`, apart from its menus, so the console's picker and the window's form read one copy.

`setupOptions` lists the run modes and providers with no I/O. `signInOptions` checks one provider's plan login. `modelOptions` lists a ready provider's models with their prices and efforts, and `checkSetup` names each field of a choice that can't play.

- The calls and their decisions are in [design/core/setup-module.md](../../../design/core/setup-module.md). The picker reads its menus from them, as [design/core/picker.md](../../../design/core/picker.md#menus) says, and the window's form will, as [design/core/bridge-window/setup.md](../../../design/core/bridge-window/setup.md) says.
- The picker's tests passed with their expectations unchanged. Their ChatGPT plan fake became ready after a sign-in that works, as the real token store does, since `modelOptions` refuses a provider that isn't ready.
- New tests cover `setupOptions` for each run mode, `signInOptions` with the plan and the key each ready or not, `modelOptions` for a ready provider, one that isn't ready, and a failed list, and `checkSetup` for each field, with a saved model that is gone.
- The step found that a plan check opens an Agent SDK session, so `setupOptions` checks no plan login, and that a model list needs the provider's key or token, so the window holds a typed key in memory before **Save**. Both changed the window steps.

## Setup command

Pull request: feat(core): set up the model apart from starting a run.

It made setup its own command. `applySetup` checks a choice against the provider's list, takes its price, and saves it only when asked. A start plays only the applied setup, and refuses with "No setup is applied" otherwise, so the `setup` phase is gone.

The picker runs at launch before the start, and the console's `e` key walks it again between runs, from the applied setup.

- `applySetup`, the setup state, and the applied setup are in [design/core/bridge-window/setup.md](../../../design/core/bridge-window/setup.md#applied-setup), and the phases and the `start` refusal in [design/core/bridge-window/control.md](../../../design/core/bridge-window/control.md#actions).
- A start that plays the applied setup, with no question after a stop, is in [design/core/bridge-window/runs.md](../../../design/core/bridge-window/runs.md).
- The setup at launch, the choice the picker starts from, **Back**, and Ctrl+C apart from leaving are in [design/core/picker.md](../../../design/core/picker.md). The **Run mode** menu starts on the setup's mode, as [design/core/run-modes.md](../../../design/core/run-modes.md#picker) says.
- The `e` key, "checking setup", and the status lines that print when the model, the phase, or the keys change are in [design/core/bridge-window/console.md](../../../design/core/bridge-window/console.md#status-line-and-keys).
- Tests cover a start with no setup and its reason in `actions`, a setup refused while a run plays, a setup saved and not saved, and each way a pick through `e` ends.
- On 2026-12-09, in a running game on a subscription token, `e` between two runs switched gpt-6.2-sol to gpt-6.1-terra. The second run's model calls named gpt-6.1-terra, and the config file saved it. **Back** kept the setup, and Ctrl+C in the picker exited.
- A second run on turn 1 sets the first run's memory aside, since the memory store reads any memory on turn 1 as another game's until phase 4's checkpoint IDs.
