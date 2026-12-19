# Distribution

How a nontechnical user gets and runs the project: the mods on the Steam Workshop, and a bridge executable on GitHub releases that launches the game and sets itself up. Version rules are in [versioning.md](versioning.md).

- The mods ship on the Steam Workshop.
- The bridge ships on GitHub releases in two forms: the [bridge window](core/bridge-window/README.md)'s installer, which holds the bridge as its sidecar, and the bare executable for live tests and a console with no install.

  The installer adds a Start menu shortcut for the window and [one for the console](core/bridge-window/build.md#installer), which runs the same bridge. The Workshop description links to the installer. [Updates](#updates) says how later versions arrive.
- The executable carries the [knowledge files](knowledge-files.md#file-layout) as Node SEA assets, so the user installs no folder next to it. `scripts/build-exe.mjs` adds every file in `packages/core/bridge/knowledge/`. In development, npm runs the bridge in its own folder, where it reads `knowledge/`. See [build-tooling.md](../findings/build-tooling.md).
- The bare executable's name holds Node's `process.platform` and `process.arch`, such as `sentient-systems-bridge-win32-x64.exe`. `packages/core/bridge/scripts/executable.mjs` sets it. The release names each system's other files with the same two values:

  - the installer, `sentient-systems-setup-<platform>-<arch>.exe`, and its signature, with `.sig` added,
  - the updater file, `latest-<platform>-<arch>.json`, in the Tauri updater's format, which names that installer and holds its signature,
  - the checksum file, `checksums-<platform>-<arch>.txt`, with the SHA-256 of each of the others.
- The mod detects a missing bridge and shows an in-game message with setup steps.
- The bridge launches the game. The user runs a "Civ VI with agents" shortcut, and the bridge starts Civ VI through Steam and waits for the tuner connection. Civ VI Lua cannot start programs, so the mod cannot start the bridge.
- On first run, the bridge asks permission and then sets `EnableTuner` to `1` in `AppOptions.txt`. The permission prompt and the Workshop description say that achievements are off while the tuner is on.
- An in-game settings box takes the API key. The game sends the key to the bridge, and the bridge saves it.
- Windows is the first platform. The tuner also works on macOS and on the native Linux build of Civ VI, where players turn it on in `AppOptions.txt`. It doesn't work under Proton or Wine. See [tuner/setup.md](../findings/tuner/setup.md).

  Each platform ships once someone has run the phase 0 gate on it, and releases from before then have no build for it. macOS builds also need signing and notarization, or Gatekeeper blocks them. [tech-debt/macos-linux-releases.md](../tech-debt/macos-linux-releases.md) adds the two.
- Gathering Storm is the first supported ruleset. Other rulesets follow.
- The repo is under the Apache License 2.0, in `LICENSE` at its root. It covers the project's own code, mods, and knowledge files, but not the game's files, which stay under Firaxis's terms.

## Updates

The bridge decides when to update and to which release, as [connect-and-load.md](core/bridge/connect-and-load.md) says. How the update lands depends on how the bridge was installed:

- **With the app.** The installer puts the app and the bridge in one folder, and the console shortcut runs that same bridge. The app updates both at once with the Tauri updater.

  It reads the updater file for its system from the release that the bridge picked, downloads that release's installer, checks its signature, and runs it. The window and the console then run the new version together.
- **The bare executable.** The bridge updates itself. It downloads the release's executable for its system and checks it against the release's checksum file for its system. Then it renames the running file aside, writes the new one in its place, and restarts.

The app's update check and the bridge's own update come with the self-update in [phase 6](../roadmap/phase-6/README.md). From the installer's first release, each release carries the signed installer, its `.sig`, and its updater file.

## Open questions

- How does a bridge that the console shortcut started tell that the app installed it, and how does it start the app's update while the app isn't running?
- Should first run tell Windows users to turn on the **Tuner** option in the Options menu, instead of editing `AppOptions.txt`? The toggle exists on Windows and writes the file. See [tuner/setup.md](../findings/tuner/setup.md#results).

## Decisions

| Decision | Reason |
| --- | --- |
| Build for the Steam Workshop and nontechnical users | The goal includes sharing the mods with friends |
| Bridge on GitHub releases, linked from the Workshop | GitHub releases give versioning and bug reports, and users trust them more than an executable in a Workshop item |
| The installer and the bare executable both ship | Most users want the window, and the console and live tests want no window. [bridge-window/build.md](core/bridge-window/build.md#decisions) has the reasons |
| An installed bridge updates through the app's Tauri updater, and the bare executable updates itself | Each install has one owner of its files. The updater replaces the app and its bridge together, so the window and the console run one version. Only the bridge can replace the bare executable |
| The app updates to the release that the bridge picked, not the newest one | The bridge must match the core mod. Each release's updater file names only its own installer, so the release's download URL picks the version |
| Each release signs its installer and uploads its updater files, from the installer's first release on | A release without them can never be an update's target. The key that signs them stays the same across releases, so it is set once, before any user installs |
| Each system's release files are named with `process.platform` and `process.arch` | One release holds the files of every system, and macOS and Linux add no extension, so a plain name would collide. Each system's job writes its own files, and the self-update picks its own from the same two values |
| The release renames Tauri's installer | Tauri names it `Sentient Systems_<version>_x64-setup.exe`, and GitHub turns the spaces in an uploaded file's name into dots. The tag already holds the version |
| The executable carries the knowledge files as SEA assets | One file to download, and the prompt text always matches the bridge's version |
| The bridge launches the game and sets `EnableTuner` | The mod cannot start programs, and users should not edit files |
| Tell users that achievements are off while the tuner is on | The toggle's label says so. Testing how long they stay off needs an account with achievements left to earn, and the warning is the same either way. See [tuner/setup.md](../findings/tuner/setup.md#results) |
| The user enters the API key in game, and the bridge stores it | Saves and multiplayer games share game setup parameters |
| Windows first, then Linux and macOS, each once it is tested | The tuner works on all three, but each platform needs a machine to run the gate on. A Linux test machine exists. macOS also needs signing and notarization |
| Gathering Storm first | One ruleset to support at the start |
| Apache-2.0 for the whole repo | OpenAI allows plan usage only for open-source apps, and Apache-2.0 is one. It lets anyone build on the project, as the AI SDK and MCP SDK it uses do, and gives a patent grant from each contributor. One license is simpler than a separate one for the knowledge files |
| Publish measured costs in the mod description | Users pay their own API bills and should know the cost before they play |

The first measured game is the [MVP gate run](../findings/agent-runs/mvp-gate/README.md#the-game): 199 turns on a Tiny map to a science victory, with `gpt-6.2-sol` on low effort.

It spent 118,716,137 tokens, about 597,000 a turn with 87% read from the cache, over 6 starts of the bridge, 5 of them ended by the ChatGPT Plus plan's usage limits. An API price per game needs a run with an API key.
