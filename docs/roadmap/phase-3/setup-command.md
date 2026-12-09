# Setup command

Make setup its own command, so a start only plays what is set up and the setup changes only while no run plays. Part of [phase 3](README.md).

## Tasks

1. **Apply.** Add `applySetup(choice, { save })` to the control layer, the `setup` state to the status, and the `setup` action. It fetches the provider's list, checks the choice against it, and takes the price from it. It writes the model to the config file only when `save` is set.

   It refuses while a run plays or is paused, and while a setup is checked. Commit: `feat(core): apply a setup apart from a start`.
2. **Launch setup.** Move the picker out of `start()`. `setUpAtLaunch` picks and applies a setup before the launch's start, and `start()` only plays the applied setup.

   Remove the question that asks whether to keep the model after a stop, and `src/model/choose.ts`. Commit: `refactor(core): set up at launch apart from the start`.
3. **Start.** Remove the `setup` phase, since the picker no longer asks inside a start. A bridge with no setup applied is `idle`, and `start` is off with the reason in `actions`. Commit: `feat(core): start only a run that is set up`.
4. **Picker start.** `pickModel` starts from a given choice, ends with **Quit** or **Back**, and tells Ctrl+C apart from leaving. Commit: `refactor(core): start the picker from a given setup`.
5. **Run mode start.** The **Run mode** menu starts on the mode of the choice the pick starts from, as the other menus do. Commit: `feat(core): start the run mode menu on the setup's mode`.
6. **Edit key.** Add the `e` key to the console while no run plays. It walks the picker from the applied setup and applies the result. **Back** keeps the setup. Commit: `feat(core): edit the setup with a key in the console`.

## Done when

Tests cover a start with no setup and the reason in `actions`, a setup applied during a run, and a setup saved and not saved. In a running game, `e` changes the model between two runs, and the second run plays with it.

## Record

- [design/core/bridge-window/runs.md](../../design/core/bridge-window/runs.md): a start plays the applied setup, with no question after a stop.
- [design/core/bridge-window/setup.md](../../design/core/bridge-window/setup.md) and [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md#calls): `applySetup`, and the phases without `setup`.
- [design/core/picker.md](../../design/core/picker.md): the setup at launch, and the choice that the picker returns.
- [design/core/bridge-window/console.md](../../design/core/bridge-window/console.md#status-line-and-keys): the `e` key.
