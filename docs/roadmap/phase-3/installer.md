# Installer

Build the bridge window's NSIS installer in CI, with a console shortcut and the files a later update needs, and release it beside the bridge executable. Part of [phase 3](README.md).

Its release is the first one meant for other people. The core releases before it are development builds.

It ships for Windows only. Each task takes the system from a name, a matrix entry, or a folder that Tauri finds on each system, so [tech-debt/macos-linux-releases.md](../../tech-debt/macos-linux-releases.md) adds macOS and Linux without redoing it.

## Tasks

1. **Plan.** Rewrite this step for every system, record how an update reaches the window and the console, and add the macOS and Linux debt. Commit: `docs: plan the installer for every system`.
2. **Data folder.** In a release build, the app passes `--config` with `sentient-systems.yaml` in its [data folder](../../glossary/core.md), from Tauri's `app_data_dir`. A debug build keeps the repo's config.

   The bridge keeps its logs, cache, memory, and sign-in in the config file's folder, so they move with it. Commit: `feat(core): keep the installed app's files in its data folder`.
3. **Executable name.** `scripts/build-exe.mjs` names the bridge executable `sentient-systems-bridge`, with `.exe` only on Windows, in the `output` of the SEA config it writes. `scripts/smoke-exe.mjs` and the app's `scripts/prepare.mjs` use the same name.

   Commit: `refactor(core): name the bridge executable for its system`.
4. **Installer build.** Add `npm run build:app`, which runs `tauri build` for the NSIS target. Its `beforeBuildCommand` runs `npm run app:prepare`, which builds the executable and the page, as the [build](../../design/core/bridge-window/README.md#build-and-release) says.

   Set the NSIS `installMode` to `currentUser`, so the install needs no admin prompt. Install it on the game machine, and check that the installed app finds its sidecar and writes its config file, logs, and cache in the data folder.

   With the window open, run the installed bridge in a terminal with the data folder's `--config`, and record what the second bridge does with the game link. Commit: `chore(core): build the bridge window installer`.
5. **Console shortcut.** Add NSIS installer hooks in `bundle.windows.nsis.installerHooks`. `NSIS_HOOK_POSTINSTALL` adds **Sentient Systems console** to the Start menu, which runs the installed bridge with the data folder's `--config`. `NSIS_HOOK_POSTUNINSTALL` removes it.

   Check that an uninstall keeps the data folder unless you choose to delete the app's data. Commit: `feat(core): add a console shortcut to the installer`.
6. **Versions.** Give the app's `package.json` a `version`, and set `version` in `tauri.conf.json` to `"../package.json"`. In `release-please-config.json`, add that file and its `package-lock.json` entry to core's `extra-files`, as for the bridge.

   `Cargo.toml` keeps `0.1.0`, so a release leaves `Cargo.lock` alone. Commit: `chore(core): give the bridge window core's version`.
7. **Updater files.** Run `npx tauri signer generate`. Add the private key and its password to the repo's secrets as `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, and keep a copy of the key outside the repo.

   Set `bundle.createUpdaterArtifacts` to `true`, so `tauri build` signs the installer and writes its `.sig`. Check what `npm run build:app` does without the key, and record it. Commit: `chore(core): sign the bridge window installer for updates`.
8. **Release.** In `.github/workflows/release.yml`, the `bridge` job's matrix, which holds only `windows-latest`, also builds the installer after the executable.

   Upload the installer, its `.sig`, and a `latest.json` that names them, beside the executable, with each file's SHA-256 in `checksums.txt`. Commit: `ci: release the bridge window installer`.

## Done when

A core release has the installer, its `.sig`, its `latest.json`, and the executable. In Windows Sandbox, the downloaded installer installs with no admin prompt and adds **Sentient Systems** and **Sentient Systems console** to the Start menu.

The window and the console both show that they wait for the tuner, since the Sandbox has no game, and both write their files in the data folder.

## Record

- [findings/tauri-window.md](../../findings/tauri-window.md): answer question 3, and add the Sandbox check, with SmartScreen's behavior, what a second bridge does with the game link, and a build without the signing key.
- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): name `npm run build:app`, and add the data folder, the per-user install, the console shortcut, the app's version, and the signed installer.
- [design/core/bridge/settings.md](../../design/core/bridge/settings.md): say that the installed app's config file sits in the data folder.
- [glossary/core.md](../../glossary/core.md): point **Data folder** at the bridge window's design.
- [design/distribution.md](../../design/distribution.md): add the console shortcut to the installer's form.
- [design/versioning.md](../../design/versioning.md#release-flow): say that the first release with the installer is the first one for other people, and the core releases before it are development builds. Add the app's version, and the installer and its updater files to the release's uploads.
