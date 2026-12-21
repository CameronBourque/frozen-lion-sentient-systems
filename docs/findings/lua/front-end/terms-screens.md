# Terms screens

Status: open. Accepting the copyright screen from the tuner is confirmed in a running game on Windows. Accepting the 2K legal screen is read from the game files and not tested.

How the copyright screen and the 2K legal screen are accepted before the main menu. See the [front-end findings](README.md).

## Questions

1. Does the 2K legal screen accept with `FiraxisLive.My2KLegalResponse` from the tuner, as the [2K legal screen](#what-we-know-now) bullet describes?

## What we know now

- **Copyright screen.** `<game>\Base\Assets\UI\FrontEnd\IntroScreen.lua` shows before the main menu. After a 5 s delay, it accepts by itself when the `Interface` user option `CopyrightAccept` equals `UI.GetAppVersion()`. Otherwise it waits for **Accept**.

  `AcceptEULA()` hides the button, calls `Events.UserAcceptsEULA()`, and saves the version with `Options.SetUserOption("Interface", "CopyrightAccept", version)` and `Options.SaveOptions()`. From game files, 2026-11-29.

  The saved version is the `CopyrightAccept` line in `UserOptions.txt`, in the folder of `AppOptions.txt`. With the line removed, the next boot shows the screen. Confirmed, 2026-11-30.
- **The copyright screen's state.** While the screen is up, the tuner lists 3 states: `Main State`, `DebugHotloadCache`, and `IntroScreen`. `ContextPtr:GetID()` in `IntroScreen` returns `Intro`, the `LuaContext` ID in `StartupScreen.xml`, so the state's name and its ID differ. Confirmed, 2026-11-30.
- **Accepting it from the tuner.** `AcceptEULA()` in `IntroScreen` accepted the screen, and saved the version to `UserOptions.txt`. The main menu's 32 states replaced `IntroScreen` 1.3 s later. Confirmed, one boot, 2026-11-30.
- **2K legal screen.** `ShowLegalDialog(dialogData)` in `<game>\Base\Assets\UI\FiraxisLive\My2K.lua` opens it in the `My2K` state. It has no cancel.

  Its agree button calls `FiraxisLive.My2KLegalResponse(agreeList)` with `AgreeCount` and each document's `ID` from `dialogData.documents`, then `OnReturn()`.

  `OnReturn()` is a global. It closes the screen and returns the dialog data, so the tuner can read the IDs from it.

  The data is local to `My2K.lua`, so the tuner calls `OnReturn()` before the accept, and `ShowLegalDialog(data)` to show the screen again when the accept fails. From game files, 2026-11-29.

## Method

1. Close the game and remove the `CopyrightAccept` line from `UserOptions.txt`, so the next boot shows the copyright screen. The 2K legal screen shows only when 2K sends new documents.
2. List the states, and run the accept calls from [what we know now](#what-we-know-now) in the screen's state, through a script under `packages/core/bridge/scripts/` that calls `TunerClient.run`. Delete the script after the check.

## Results

With the `CopyrightAccept` line removed on 2026-11-30, the boot stopped at the copyright screen with 3 states listed. `AcceptEULA()` in `IntroScreen` accepted it, and the main menu's states replaced `IntroScreen` 1.3 s later.

Date checked: running game on Windows on 2026-11-30, and the game files on 2026-11-29.
