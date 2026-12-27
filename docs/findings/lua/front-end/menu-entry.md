# Main menu entry

Status: confirmed. A mod's script added a button to the main menu, opened a screen from it, and hosted a game, with the game's `MainMenu.lua` left in place and beside a mod that replaces it.

How a mod adds an entry to the main menu, and why it can't do so by replacing `MainMenu.lua` and loading the game's own copy. See the [front-end findings](README.md).

## Questions

None open.

## What we know now

Confirmed on Windows, Civ VI 1.0.12.74, 2026-12-27, unless a line says otherwise:

- **A replaced `MainMenu.lua` can't load the game's.** `include` looks only at the file name. Every spelling loaded the mod's own file again: the name, each relative path, and the full path of the game's file. See [Results](#results).

  The game's script never ran, so the main menu had no entries. The front end has no `loadfile`, `dofile`, `io`, or `require` either.
- **`ReplaceUIScript` does nothing in `<FrontEndActions>`.** With `MainMenu` as its context, its script never ran. The game's `MainMenu.lua` ran as usual.
- **Only one replaced `MainMenu.lua` runs.** With the Workshop mod in item 2357532056, the test mod's copy never ran. That mod's import has a `LoadOrder` of 9999, and the test mod's had none. A higher `LoadOrder` for the test mod was not tested.
- **`Test.lua` is an empty screen that the front end always loads.** `FrontEnd.xml` loads a `Test` context on Windows only, after `MainMenu`. The game's `Test.lua` prints one line, and its `Test.xml` says that it can be changed to anything. From game files.
- **A mod can replace `Test.lua` and `Test.xml`.** A front-end `ImportFiles` action loaded both, in the `Test` state.
- **That script reaches the main menu's controls.** `ContextPtr:LookUpControl("/FrontEnd/MainMenu/MainMenuOptionStack")` returned the stack of entries. `ContextPtr:BuildInstanceForControl` added a button to it from an instance in the mod's `Test.xml`.
- **The game's entries still work.** With the button added, **Single Player** opened its submenu. The button also worked while that submenu was open.
- **The menu moves the button to the top each time it shows.** The menu builds its own entries again, and the button ends up first.

  `OnShow` in `MainMenu.lua` calls `LuaEvents.UpdateFiraxisLiveState()` after it builds them. A handler that called `AddChildAtIndex(button, 2)` there kept the button after **Multiplayer**. The index starts at 0.
- **The button opens a screen of the mod's own.** Its callback calls `ContextPtr:LoadNewContext` once, then `UIManager:QueuePopup`. A click opened the screen, and Esc and its **Close** button each closed it.
- **The `Test` state can host a game.** After `include("PlayerSetupLogic")`, the calls in [game-setup.md](game-setup.md#what-we-know-now) and `Network.HostGame` with `SERVER_TYPE_NONE` started a game, which reached turn 1. It can host an online game too, as [joining-screen.md](joining-screen.md#what-we-know-now) shows.
- **It all works again after a game.** After an exit to the main menu, `Test.lua` ran again, added the button, and opened the screen.
- **It works beside a mod that replaces the main menu.** With the Workshop mod in item 2357532056 on, the menu showed that mod's version label and the button.
- **An edit to `Test.lua` adds a second button.** The file runs again with the main menu open, and the first button stays until the next restart or exit from a game.
- **A new mod is off in a mod group of your own.** The test mods stayed off until `Modding.EnableMod`, and each one's files loaded after a restart.

### Animation

How the menu's own entries move, from `BuildMenu` and `TopMenuOptionAnimationCallback` in the game's `MainMenu.lua`. An entry with the same animation moved with them, frame by frame:

- **Each entry slides in after the one above it.** Its `FlagAnim` starts 0.18 s after the last one's, and its label fades in 0.2 s after its flag starts. The first start of the game adds 1.5 s to every entry.
- **`GetPauseTime` reads an entry's delay.** After a start of the game, **Multiplayer** read 1.86 s and the entry below it 2.04 s.
- **A callback stops the slide.** The flag slides out to -10 and turns back. The callback stops it at a progress of 0.2, where its offset is -21.
- **A menu that shows with a submenu open doesn't play it.** `BuildAllMenus` then builds only the submenu again.

## Method

1. In a test mod, import `UI/FrontEnd/MainMenu.lua` in `<FrontEndActions>`. In it, call `include` with each spelling of the game's file, and print the list it returns and whether `BuildMenu` exists.

   Set a global before each call, and return at the top of the file when it is set, so that the file doesn't load itself forever.
2. In a second test mod, add a `ReplaceUIScript` action with the `LuaContext` `MainMenu` to `<FrontEndActions>`. Print a line from its script.
3. In a third test mod, import `UI/Test.lua`, `UI/Test.xml`, and a screen's `.lua` and `.xml`. Put an instance with a `GridButton` in the `ShellFlag` style in `Test.xml`.
4. In `Test.lua`, build the instance in the stack, and add a handler for `LuaEvents.UpdateFiraxisLiveState` that puts it at index 2.
5. Turn the mod on, and restart the game. Click the button, and close the screen with Esc and with its button. Open **Single Player**, and click the button again.
6. Run the calls in [game-setup.md](game-setup.md#what-we-know-now) in the `Test` state. On turn 1, call `Events.ExitToMainMenu()` in `InGame`, and open the screen again.
7. Turn on the Workshop mod in item 2357532056, and restart. Then turn on the first test mod too, and restart.
8. Turn the mods back to how they were, and delete the test mods.

## Results

What `include` loaded from the replaced `MainMenu.lua`:

| Name | Loaded |
| --- | --- |
| `LobbyTypes` | The game's file |
| `MainMenu`, `MainMenu.lua` | The mod's own file |
| `FrontEnd/MainMenu`, `UI/FrontEnd/MainMenu`, `UI/FrontEnd/MainMenu.lua` | The mod's own file |
| `Assets/UI/FrontEnd/MainMenu` | The mod's own file |
| `Base/Assets/UI/FrontEnd/MainMenu`, with and without `.lua` | The mod's own file |
| The full path of the game's file, with and without `.lua` | The mod's own file |

What ran with each set of mods:

| Mods on | `MainMenu.lua` that ran | Button |
| --- | --- | --- |
| The replaced `MainMenu.lua` | The mod's, with no entries | None |
| `ReplaceUIScript` and the replaced `Test.lua` | The game's | Not built yet, but the script found the stack |
| The replaced `Test.lua` | The game's | Shown |
| The replaced `Test.lua` and item 2357532056 | Item 2357532056's | Shown |
| All three replaced files | Item 2357532056's | Shown |

Date checked: running game on Windows, and the game files, on 2026-12-27.
