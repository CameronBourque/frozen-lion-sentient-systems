# Main menu entry from the test screen

The agent players mod adds its main menu entry from a replaced `Test.lua`, a leftover test screen of the game, and not from the `MainMenu` state that owns the menu.

This debt blocks no phase or step. `Test.lua` adds the entry and opens the lobby, and the lobby hosts the game.

## Now

- `packages/agents/mod/UI/Test.lua` and `Test.xml` replace the game's empty files of the same names. The script finds the menu's stack by its path, `/FrontEnd/MainMenu/MainMenuOptionStack`, and adds a button to it.
- The menu rebuilds its own entries each time it shows, so the script moves the button back into place and copies the animation of the game's entries. See [menu-entry.md](../findings/lua/front-end/menu-entry.md#what-we-know-now).
- The button is in `MainMenu`, and its callbacks are in `Test`, so the entry spans two Lua states.
- Another mod that replaces `Test.lua` would take the entry's place.
- A replaced `MainMenu.lua` was turned down, because [only one mod's copy runs](../findings/lua/front-end/menu-entry.md#what-we-know-now) and a game update can make the copy stale. The game now gets only security updates, so a stale copy is unlikely. The clash with other mods remains.

## Proposal

Replace a small file that `MainMenu.lua` includes, so that the mod's code runs in the `MainMenu` state while the game's `MainMenu.lua` stays as it is.

`LobbyTypes.lua` in `<game>\Base\Assets\UI\FrontEnd\Multiplayer\` is the smallest one, with 66 lines. The mod's copy keeps the game's code and adds the entry when it runs in `MainMenu`. No test has tried it.

`HostGame.lua`, `Lobby.lua`, and other screens include the file too, so the added code must do nothing in their states.

## Questions

- Does a front-end `ImportFiles` action replace a file that `MainMenu.lua` includes, at the start of the game and after an exit from a game?
- Can code in the included file add an entry to the menu's own list? `MainMenu.lua` keeps that list in a local variable, and it runs its includes before it makes the list.
- Do the game's multiplayer screens still work with the replaced file?
- Does the entry show beside the Workshop mod in item 2357532056, which replaces `MainMenu.lua`?

## Done when

The entry comes from code in the `MainMenu` state, with no replaced `Test.lua`, and it shows after a start of the game and after an exit from a game. If the tests rule that out, [agent-option.md](../design/agents/slot-type/agent-option.md#decisions) says why `Test.lua` stays.
