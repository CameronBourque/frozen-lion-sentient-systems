# Build and release

How the bridge window app is built, checked in CI, and released. Part of the [bridge window](README.md).

## Build

- `npm run app` runs `tauri dev --no-dev-server`, and `npm run build:app` runs `tauri build`, from the `@tauri-apps/cli` in the root dev dependencies.
- Before each, Tauri runs `npm run app:prepare` and waits for it. It builds the page into `ui/dist/` first, then the bridge into `src-tauri/binaries/` under the sidecar's target name.
- The page build copies `ui/index.html`, and esbuild bundles `ui/src/main.ts` into `main.js` for the browser and `ui/styles/index.css` into `style.css`, so the page loads one of each.

  The build fails if the bundle holds a Node module or any package, which catches a bridge module that brings in yaml or zod.
- Rust 1.100 is pinned in `src-tauri/rust-toolchain.toml`, and `Cargo.lock` pins the crates. CI runs rustfmt, clippy, the Rust tests, and the release build in one `app` job on `windows-latest`, after `app:prepare`.
- The Rust tests sit in `src-tauri/test/`, which mirrors `src/`, and each module loads its tests with `#[path]`.
- The release's `core-files` job runs once for each system in its matrix. It runs `npm run build:app:release` with the signing secrets, which builds the bridge executable first, then `smoke:exe`.

  `scripts/release-files.mjs` then gathers the system's files into one folder, and the job uploads them all to the core release. [distribution.md](../../distribution.md) names each file and says what it is for.

## Installer

- `bundle.active` in `tauri.conf.json` turns on the bundle step. Without it, `tauri build` builds the app and no installer.
- Each system's bundle settings sit in `src-tauri/tauri.<system>.conf.json`, which Tauri merges into `tauri.conf.json` on that system. `tauri.windows.conf.json` builds only the NSIS installer, into `src-tauri/target/release/bundle/nsis/`.
- The installer installs for the current user, into `%LOCALAPPDATA%\Sentient Systems`, with no admin prompt. It puts the bridge beside the app as `sentient-systems-bridge.exe`, and adds a **Sentient Systems** shortcut to the Start menu and an uninstall entry for the user.
- An install hook, `src-tauri/windows/hooks.nsh`, adds **Sentient Systems console** to the Start menu. It runs the installed bridge in a terminal with the data folder's `--config`, through `cmd /c`, which waits for a key when the bridge exits with an error.

  An uninstall removes it, except in an update, as for Tauri's own shortcut.
- The app has core's version. Release-please writes it into the app's `package.json`, and `tauri.conf.json` reads it from there, so the installer's name, the uninstall entry, and the app's file version carry it. `Cargo.toml` keeps `0.1.0`.

  An installer of a newer version installs over the old one in place, and keeps the shortcuts and the data folder.
- `npm run build:app:release` adds `src-tauri/tauri.release.conf.json`, which sets `bundle.createUpdaterArtifacts`. Tauri then signs the installer with `TAURI_SIGNING_PRIVATE_KEY` and its password, and writes its `.sig` beside it. Without the key, the build stops. `npm run build:app` signs nothing.

  The updater's public key is `plugins.updater.pubkey` in `tauri.conf.json`. Tauri needs it to sign, and the app's [update](../../distribution.md#updates) checks each installer against it. The config makes the app's generated code use `serde_json`, so `Cargo.toml` lists it.
- The bridge's files stay in the app's [data folder](README.md#parts), apart from the install folder.
- The user uninstalls from **Settings > Apps**, with `uninstall.exe` in the install folder, or from the installer run again over the same version, which offers to uninstall.

  An uninstall removes the app, the bridge, both shortcuts, and the uninstall entry. It keeps the data folder unless the user ticks **Delete the application data**, which also deletes the window's WebView2 data. A silent uninstall keeps it.

## Decisions

| Decision | Reason |
| --- | --- |
| The Tauri CLI comes from npm | `package-lock.json` pins its version on every machine and in CI, and npm installs it with no Rust build. `cargo install tauri-cli` builds it, and each machine keeps the version it last built |
| Tauri runs `npm run app:prepare` before each dev run and build, and waits for it | The Rust build reads the page and the sidecar, and a build that starts before them copies the old sidecar. `tauri dev` doesn't wait for its before command unless the config sets `wait` |
| `npm run app` turns off the Tauri CLI's dev server | The dev server serves the page from `http://127.0.0.1:1430`, which the control API's CORS refuses. Without it, the page comes from `http://tauri.localhost`, as in the installed app |
| The page build fails on a Node module or a package in the bundle | Lint checks only the page's own imports. A bridge module the page may import could later import one that brings in yaml or zod, and the bundle would grow with no error. The page needs no package, since Tauri's API is a global |
| Every Rust check runs in one Windows job after `app:prepare` | Clippy and the tests compile the app, which reads `ui/dist/` and the Windows sidecar that `app:prepare` writes. Linux would also need WebKitGTK. One job builds the executable once, for the smoke test and the sidecar |
| CI builds the release app, not the debug app | `cargo test` already compiles and links the debug app. Only the release build has the LTO profile and the Windows subsystem that ship. A warm release build took 1 minute 46 seconds on 2026-12-11, most of it the LTO link |
| The Rust tests sit in `src-tauri/test/` and load with `#[path]` | It matches the bridge's `test/` beside `src/`. A test file is a child module, so it reaches private functions and nothing turns public for a test. Cargo's `tests/` sees only a library's public items, and the app is a binary |
| The Rust code has no coverage gate | Most of it calls Tauri and the sidecar, which a test can't run without the app and the bridge. The tests cover the parsing and the arguments, and the local app run covers the rest |
| The installer installs for the current user | It needs no admin prompt, and the user owns the install folder, so an update writes it with no prompt either. Each Windows user who plays installs their own copy |
| Each system's bundle settings sit in `tauri.<system>.conf.json` | Tauri merges the file for the system it builds on, so adding macOS or Linux adds a file and leaves the shared config and the Windows build alone |
| The installer always adds both shortcuts, with no page to choose | Both run the one installed bridge, so the console costs no space and no update of its own. Tauri's installer has no page for parts, and adding one means keeping a copy of its whole script in step with Tauri |
| The console shortcut runs the bridge through `cmd /c`, which pauses after a failed exit | A bridge that can't start, such as on a config file with errors, would close its window before the user reads why. A clean quit exits with code 0 and closes the window |
| The console and the window need no guard against each other | The tuner takes [one client at a time](../../../findings/tuner/protocol.md#what-we-know-now), so a second bridge waits and takes the link when the first exits |
| `tauri.conf.json` reads its version from the app's `package.json`, not `Cargo.toml` | Release-please already writes the bridge's JSON versions, so the app is two more `extra-files` entries. Bumping `Cargo.toml` would leave the app's line in `Cargo.lock` behind, and each build would rewrite it |
| The updater's public key is in `tauri.conf.json`, in the repo | The release build needs it to sign, and the app checks every update against it, so every release carries the same key. In the repo, a change to it shows in review. It can check signatures but not make them |
| Only `npm run build:app:release` signs | A build that writes updater files fails without the private key. A local build needs no secret, and only the release workflow holds the key |
| The private key and its password are repo secrets, with a copy outside the repo | If the key is lost, installed apps can't take an update in place again, and each user reinstalls by hand |
| One release job builds each system's bridge, installer, and updater files | `app:prepare` already builds the bridge, so one build makes the files the installer holds and the files that ship apart from it. A system that fails to build leaves the other systems' files whole |
| A script, not the workflow, gathers and names the release files | It runs the same on a local build, and the names and the updater file's format live in one file of code |
| An uninstall keeps the data folder unless the user ticks the box | The folder holds API keys, the sign-in, and the agent's memory, which a reinstall should find. Tauri's uninstaller offers the box, so the user can still remove it all |
| The installer and the bare executable both ship | Most users want the window. The console in a terminal and live tests need no window and no Rust |
