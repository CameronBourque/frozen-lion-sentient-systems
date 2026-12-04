# Console limits menu

Add the `l` key and the **Limits** menu, so a terminal user sets the turn count and spending limits for the session. Part of [phase 3](README.md).

## Tasks

1. **Menu rows.** Add `limitRows(status)`, a pure function that returns the label of each row that [console.md](../../design/core/bridge-window/console.md#limits-menu) shows, with each value, `(set for this session)` on an override, and **Back**. `l` shows them with `askMenu`.

   Commit: `feat(core): list the limits in a console menu`.
2. **Ask for a value.** Choosing a row asks for its value with `node:readline`, with the unit and the current value in the question. Blank means no limit. A row with an override first asks **New value** or **Use config value**. A refused value prints the control layer's message and asks again.

   Esc goes back to the menu. Commit: `feat(core): set a limit from the console menu`.

## Done when

Tests cover each row's label, a set value, a refused value, a blank value, and **Use config value**. In a running game, a turn count of 1 set from the menu stops the run after one turn.

## Record

Nothing new. [console.md](../../design/core/bridge-window/console.md) already describes it.
