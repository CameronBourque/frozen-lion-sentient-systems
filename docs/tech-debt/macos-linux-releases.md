# macOS and Linux releases

The bridge window's installer and the bridge executable for macOS and Linux, which core releases don't build yet.

This debt blocks no phase 3 step. The [installer](../roadmap/phase-3/done/release.md#installer) step builds for Windows only, and takes the system from a name, a matrix entry, or a folder that Tauri finds on each system.

## Now

- The `core-files` job in `.github/workflows/release.yml` builds the executable and the installer in a matrix of only `windows-latest`. `packages/core/app/scripts/release-files.mjs` knows only the Windows installer. The `app` job in `.github/workflows/ci.yml` runs only on `windows-latest`.
- The bridge's code picks the system where it differs, such as `browserCommand` in `packages/core/bridge/src/model/sign-in/browser.ts`.
- No one has run the phase 0 gate on macOS or Linux. [findings/tuner/setup.md](../findings/tuner/setup.md#questions) asks which builds open the tuner, and [findings/tauri-window/window.md](../findings/tauri-window/window.md#questions) asks whether the app runs on Linux with WebKitGTK.
- Tauri's `app_data_dir` already gives each system's [data folder](../glossary/core.md), such as `~/.local/share/dev.sentient-systems.window` on Linux and `~/Library/Application Support/dev.sentient-systems.window` on macOS.
- [Our DLL](../design/agents/dll/README.md) is for the Windows game, and can't load in the macOS or Linux one. Only a build on Windows adds the SQL that names it to the agent players mod, so a macOS or Linux checkout doesn't have it.

  **Risk.** On Windows, SQL that names a missing DLL [stops each game that uses the mod](../findings/dll/loading.md#when-the-dll-cant-work). If macOS and Linux do the same, a release built on Windows stops every new game there. Hosted games don't need the DLL, so leaving out the SQL keeps them.

## Proposal

Add each system as a matrix entry in the release and in the app's CI job, once it passes the phase 0 gate on a real machine, as [distribution.md](../design/distribution.md) says:

- **Linux.** An AppImage, the only Linux bundle that the Tauri updater can replace, built on `ubuntu-latest`. The app's CI job needs WebKitGTK there. A Linux test machine exists.

  The console shortcut is a `.desktop` entry with `Terminal=true`.
- **macOS.** A `.dmg`, built on `macos-latest`. Apple Silicon runs no unsigned program, and the SEA build breaks Node's signature, so the build signs the executable again.

  Gatekeeper blocks a download that isn't notarized until the user allows it in System Settings, so a release needs an Apple Developer account, signing, and notarization. macOS has no console shortcut, so Mac users run the console from the bare executable.

## Questions

- Who runs the phase 0 gate on a Mac, and who holds the Apple Developer account?
- Does the macOS executable ship for Intel Macs too, or only for Apple Silicon?
- What does the game do on macOS and Linux when a mod's SQL names a DLL that it can't load?
- Can one mod hold SQL that runs only on Windows? If not, macOS and Linux need a copy of the mod without it, but a Workshop item is the same for every system.
- Does Linux also ship a `.deb`, which the Tauri updater can't replace?

## Done when

A core release has the installer and the executable for each system that passed the phase 0 gate. On a clean machine of each system, the installer installs an app that shows the window, and the console runs. A hosted game with an agent starts there with the agent players mod on.
