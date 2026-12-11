# Installer

Build the bridge window's NSIS installer in CI, and release it beside the bridge executable. Part of [phase 3](README.md).

Its release is the first one meant for other people. The core releases before it are development builds.

## Tasks

1. **Installer build.** Add `npm run build:app`, which runs `tauri build` for the NSIS target. Its `beforeBuildCommand` runs `npm run app:prepare`, which builds the executable and the page, as the [build](../../design/core/bridge-window/README.md#build-and-release) says.

   Install it on the game machine, and check that the installed app finds its sidecar, and that the bridge writes its config file and logs next to it, which needs a folder the user can write to.

   Commit: `chore(core): build the bridge window installer`.
2. **Versions.** Add `app/src-tauri/Cargo.toml` and `app/src-tauri/tauri.conf.json` to the core package's `extra-files` in `release-please-config.json`, so the app has core's version. Commit: `chore(core): give the bridge window core's version`.
3. **Release.** In `.github/workflows/release.yml`, build the installer on `windows-latest` and upload it beside the executable, with its SHA-256 in `checksums.txt`. Commit: `ci: release the bridge window installer`.

## Done when

A core release has the installer and the executable, and the installer, downloaded in Windows Sandbox, installs an app that starts and shows the window. The Sandbox has no game, so the window shows that it waits for the tuner.

## Record

- [findings/tauri-window.md](../../findings/tauri-window.md): answer question 3, and add the Sandbox check, with SmartScreen's behavior.
- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): name `npm run build:app`.
- [design/versioning.md](../../design/versioning.md#release-flow): say that the first release with the installer is the first one for other people, and the core releases before it are development builds.
