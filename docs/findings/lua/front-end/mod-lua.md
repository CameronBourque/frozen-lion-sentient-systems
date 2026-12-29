# Mod Lua in the front end

Status: confirmed. A replaced front-end screen that loads, a main menu button that opens a screen of the mod's own, a mod's front-end UI context that doesn't load, and a print on the exit to the main menu are confirmed in a running game on Windows.

Whether a mod can run Lua in the front end, and what the bridge sees when a game exits to the main menu. See the [front-end findings](README.md).

## Questions

None open.

## What we know now

- **A front-end UI context doesn't load.** An `AddUserInterfaces` action with `<Context>FrontEnd</Context>` in a mod's `<FrontEndActions>` made no Lua state, and its script printed nothing to `Lua.log`. The mod was on, and `Modding.log` had no line for the action. Confirmed, one boot, 2026-11-29.
- **A replaced front-end screen loads.** A mod's front-end `ImportFiles` action with `UI/FrontEnd/MainMenu.lua` replaced the game's file of that name. The copy ran in the `MainMenu` state on the first boot, with the mod on at once. Confirmed, one boot, 2026-12-21.

  Its print reached `Lua.log` from `MainMenu`, and a global it set read `true` there from the tuner. The state list held the same 32 states as without the mod, and `Lua.log` had no errors. `Modding.log` listed the mod, with no line for the import.
- **A main menu button opens a screen of the mod's own.** The replaced `MainMenu.lua` added an entry with a plain-text label to `m_defaultMainMenuOptions`. Its callback calls `ContextPtr:LoadNewContext("SentientSystemsTestScreen")` once, then `UIManager:QueuePopup` on it. Confirmed, 2026-12-21.

  The screen's `.xml` and `.lua` came in through the same front-end `ImportFiles` action. The click made a `SentientSystemsTestScreen` state, and the panel showed over the menu.

  Its **Close** button and Esc both closed it with `UIManager:DequeuePopup(ContextPtr)`, and it opened again.
- **The game's own entries still work.** With the button added, **Single Player**, its submenus, and the other entries opened their screens and backed out to the menu. Confirmed, 2026-12-21.
- **New front-end files need a restart.** After the button and the screen's files were added, the button showed with no restart, and a click opened a blank screen. After a restart, it opened the panel. Why the menu changed with no restart is not known. Confirmed, one boot each, 2026-12-21.
- **`include` doesn't find a new file after a game.** The replaced `MainMenu.lua` included a file with a name that the game doesn't have. It loaded at the boot. After a game and an exit to the main menu, `include` raised no error and loaded nothing, by name or by path.

  A file in a front-end `ImportFiles` action [was found](../save-screens.md#the-load-screen).

  The replaced `MainMenu.lua` still ran, and `ContextPtr:LoadNewContext` still loaded the mod's screen. With the code moved into `MainMenu.lua`, the button worked after an exit. Confirmed, one exit each, 2026-12-22.
- **An edit to the replaced file reloads it.** `MainMenu.lua` ran again with the edit while the main menu was open, with no restart. Confirmed, 2026-12-22.

  Close the mod's screen before the edit. With the screen open, the reload removed it and left the main menu hidden. `UIManager:DequeuePopup(ContextPtr)`, then `UIManager:QueuePopup(ContextPtr, PopupPriority.Low)`, in `MainMenu` brought the menu back.
- **Another mod can replace the same file.** The Workshop mod in item 2357532056 imports its own `ui/mainmenu.lua` in `<FrontEndActions>` too. Which copy wins, and how a mod adds an entry with no replaced `MainMenu.lua`, is in [menu-entry.md](menu-entry.md).
- **No front-end hook loads extra files.** In `<game>\Base\Assets\UI\`, the files that call `include("Name_", true)` to load the files that match a prefix are all in-game screens. None is in `FrontEnd\`. From game files, 2026-11-29.
- **Front-end actions in other mods.** The game's own `.modinfo` files use `UpdateDatabase`, `UpdateText`, `UpdateIcons`, `UpdateArt`, `UpdateColors`, `AddMap`, and `ImportFiles` in `<FrontEndActions>`, and import no Lua.

  The mod manager mod in Steam Workshop item 1601259406 changes a front-end screen by importing its own `UI/mods.lua` and `mods.xml` in place of the game's. From game files, 2026-11-29.
- **The exit event.** `OnYes` in `<game>\Base\Assets\UI\Menus\InGameTopOptionsMenu.lua`, `EndGameMenu.lua`, and `ActionPanel.lua` call `Events.ExitToMainMenu()` to exit to the main menu. `ARXManager.lua` listens for it in game. From game files, 2026-11-29.
- **A print on the exit gets through.** A print from an `Events.ExitToMainMenu` handler in the core mod's UI state reached the tuner client 0.27 s before the first front-end output. The socket stayed open. Confirmed, one exit from the pause menu, 2026-11-29.
- **The tuner reaches the front end.** The bridge can run Lua in `MainMenu` and list the states, as [game-setup.md](game-setup.md) and [state-list.md](../state-list.md#state-list-over-a-session) describe. Confirmed, 2026-11-29.

## Method

1. Add an `AddUserInterfaces` action with `<Context>FrontEnd</Context>` to `<FrontEndActions>` in a test copy of the core mod's `.modinfo`, with a script that prints a line. Restart the game. Check the state list, `Lua.log`, and `Modding.log`.
2. To check a replaced screen, copy `<game>\Base\Assets\UI\FrontEnd\MainMenu.lua` into a test mod with a print and a global at the top, and import it with a front-end `ImportFiles` action.
3. Restart the game. Check `Lua.log`, `Modding.log`, and the state list, and read the global in `MainMenu` from the tuner.
4. For a button, add an entry to `m_defaultMainMenuOptions` whose callback loads a screen of the mod's own with `ContextPtr:LoadNewContext` and opens it with `UIManager:QueuePopup`. Import the screen's `.xml` and `.lua` with the same action, and restart.
5. Click the button, close the screen with its button and with Esc, and open the game's own entries. Check `Lua.log` and the state list.
6. To check the exit, start a game, and listen to the tuner's output with a script under `packages/core/bridge/scripts/` that logs each line with its time. Exit to the main menu from the pause menu.
7. Check that the core mod's `GAME_EXIT` line comes before the front-end output. Delete the script after the check.

## Results

On 2026-11-29, the front-end UI context made no state and printed nothing, after one boot with the mod on. On the exit from the pause menu, the core mod's print reached the tuner client 0.27 s before the first front-end output.

On 2026-12-21, the replaced `MainMenu.lua` printed `SENTIENT_HOOK_TEST MainMenu.lua from the test mod loaded` from `MainMenu` on the first boot. Its global read `true` from the tuner, and the mod read as enabled.

After the button was added and the game restarted, `Lua.log` showed the click in `MainMenu`, the screen's load in `SentientSystemsTestScreen`, and a show for each of two opens. The state list grew from 32 states to 38: `SentientSystemsTestScreen`, and the screens the game's own entries load.

Date checked: running game on Windows on 2026-11-29 and 2026-12-21, and the game files on 2026-11-29.
