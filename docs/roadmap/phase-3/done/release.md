# Phase 3: release steps

The finished steps of [phase 3](../README.md) that build and release the bridge window for other people. The step table's `#` column sets their order.

## Installer

Pull request: feat(core): release the bridge window installer.

It built the bridge window's NSIS installer, with a console shortcut and the files a later update needs, and set the core release to build, sign, and upload it beside the bridge executable, for Windows only.

- **Data folder.** A release build of the app passes `--config` in its [data folder](../../../glossary/core.md), from Tauri's `app_data_dir`, so the bridge's config, logs, cache, memory, and sign-in stay there. A debug build keeps the repo's config.
- **Executable name.** `packages/core/bridge/scripts/executable.mjs` names the bridge executable for its system and CPU, such as `sentient-systems-bridge-win32-x64.exe`, and the build, the smoke test, and the app's sidecar read it.
- **Installer.** `npm run build:app` builds an NSIS installer that installs for the current user with no admin prompt, puts the bridge beside the app, and adds the **Sentient Systems** shortcut and an uninstall entry.
- **Console shortcut.** An install hook adds **Sentient Systems console**, which runs the installed bridge with the data folder's config and pauses on a failed exit. An uninstall removes it, except in an update.
- **Versions.** The app takes core's version from its `package.json`, which release-please writes, so the installer, the uninstall entry, and the app's file version carry it.
- **Updater files.** The updater's public key is in `tauri.conf.json`, and the private key and its password are repo secrets. `npm run build:app:release` signs the installer and writes its `.sig`, and a plain build signs nothing.
- **Release.** The release's `core-files` job builds the bridge and the signed installer, runs the smoke test, and uploads the executable, the installer, its `.sig`, an updater file, and a checksum file, each named for its system. `packages/core/app/scripts/release-files.mjs` gathers them.
- macOS and Linux releases are [tech debt](../../../tech-debt/macos-linux-releases.md).
- On 2026-12-19, the installer installed silently on the game machine, and the app ran the bridge from the install folder with the data folder's config. The console shortcut started the bridge, and paused when the bridge was killed.

  A second bridge waited while the first held the tuner, and took the link when it exited. An uninstall removed the app and both shortcuts and kept the data folder, and an installer of a newer version upgraded in place and kept both.

  A build without the private key stopped after the installer with Tauri's message, and a throwaway key wrote the `.sig`. The gathering script wrote the five release files from a local build, with a placeholder signature.
- The check of a downloaded installer in Windows Sandbox needs a real release, so it moved to the [phase 3 gate](gate.md#phase-3-gate).

Where the results live:

- The build, the installer, its shortcut, its uninstall, its version, its signing, and the release job are in [bridge-window/build.md](../../../design/core/bridge-window/build.md), and the data folder is in [bridge-window/README.md](../../../design/core/bridge-window/README.md#parts).
- The release's files and how an update reaches the window and the console are in [distribution.md](../../../design/distribution.md), and the first release for other people in [versioning.md](../../../design/versioning.md#release-flow).
- The installer facts are in [findings/tauri-window/installer.md](../../../findings/tauri-window/installer.md), and the one tuner client in [findings/tuner/protocol.md](../../../findings/tuner/protocol.md).
