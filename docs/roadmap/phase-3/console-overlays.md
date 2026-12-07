# Console menus in the full screen

Draw the picker, the **Limits** menu, and the text question as a box over the log pane, so the full-screen console never leaves the screen while a menu asks. Part of [phase 3](README.md).

## Tasks

1. **Box layout.** Add a pure function that lays a menu or a text question out as a box over the log pane's rows, with the same rows, scroll arrows, and warning line as the line menus. Commit: `feat(core): lay out menus over the full-screen console`.
2. **Focus.** Run one key reader for the session, which passes each key to the menu that asks, or else to the key table, as [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#keys-and-focus) describes. Commit: `feat(core): pass the console keys to the menu that asks`.
3. **Menus.** Give the picker and the console an `Ask` and an `AskText` that draw the box, in place of leaving the screen. The log pane keeps drawing under the box, and the full-screen console holds no output. Commit: `feat(core): ask the menus in the full-screen console`.

## Done when

Tests cover the box at several sizes, and keys that reach the menu and not the key table. In a running game, the startup picker and the **Limits** menu ask in a box, the log lines keep arriving under it, and Esc and **Back** close it.

## Record

The menus and the focus: [full-screen-console.md](../../design/core/bridge-window/full-screen-console.md#menus). Held output only in the line console: [console.md](../../design/core/bridge-window/console.md#held-output).
