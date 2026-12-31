# Our DLL

The DLL of the agent players mod, which a [local game](slot-type/game-modes.md#local) needs. What a hook does, and how each one was found, is in the [DLL findings](../../findings/dll/README.md).

## What it does

In a local game, the game delivers no request or deal to a player who isn't the local player, and [the round stops](../../findings/dll/ai-requests/hook.md#why-the-round-stops). The hooks make it send a notification, as a hosted game does.

| Hooks | Finding |
| --- | --- |
| An AI's request to an agent becomes a notification, and the round goes on | [hook.md](../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on) |
| A request that the game would replace or refuse is kept | [keeping.md](../../findings/dll/ai-requests/keeping.md) |
| A deal between two human seats reaches its receiver | [human-deals.md](../../findings/dll/human-deals.md#the-hook-that-delivers-it) |
| `HasPendingDeal` answers whether the hooks are on | [status.md](../../findings/dll/status.md#whether-our-hooks-are-on) |

## When it acts

The game loads the DLL in every Gathering Storm game while the mod is on, ordinary games included. So the hooks pass every call through until the agent players mod turns them on, and it does that only in a local game with agents.

The switch is a second pair of numbers for `HasPendingDeal`, like the one that reads the status. The hooks turn off again when the game ends. No test has used such a switch yet.

## Two ways in

The mod holds the same hooks twice:

- **The DLL that the game loads.** The mod's data names it in [the `GameCores` row](../../findings/dll/loading.md#how-the-game-picks-the-dll). The SQL [saves the old row](../../findings/dll/chaining.md#finding-the-old-row) first, so our DLL can load the DLL that another mod named there.

  The game's DLL loads first, then the other mod's. Each export goes to the other mod's DLL when it has one, and to the game's otherwise. Our hooks go in last.
- **A plugin of Civ6DllLoader.** That loader [ignores the row](../../findings/dll/loader-plugin.md#both-ways-in-one-mod) while a gameplay plugin is on.

Before it adds a hook, the DLL compares the bytes of every function it hooks with the game's file. When one differs, it hooks nothing.

## When the hooks aren't on

Lua can read the status only in game, because the game loads the DLL as a game starts. So there are two checks:

- **In the lobby.** Before a local game, it checks that the game's version is one that our DLL knows. If not, it doesn't start the game, and says that the mod needs an update.
- **In game.** After each start and load of a local game with agents, the agent players mod reads the status before your first turn. If the hooks aren't on, a message says why, and its only button exits to the main menu.

| What Lua finds | What the message says |
| --- | --- |
| The row names another mod's DLL | The name of that mod, and to turn it off |
| Our row, and a `DllLoader` table | A plugin of Civ6DllLoader blocked ours. Its log, `Civ6DllLoader_Loader.log`, names the plugin |
| Our row, and no `DllLoader` table | The game's files aren't a version that the mod knows |

## Code

The source is C++ in `packages/agents/dll/`. It uses [MinHook](https://github.com/TsudaKageyu/minhook) to add the hooks, and no code from another Civ VI mod.

**The mod is all that a user installs.** The build compiles MinHook and Microsoft's C++ runtime into the DLL, and the DLL reads databases with the SQLite that Windows has. MinHook's source is in the repo at a pinned version, and its license ships in the mod's folder.

The code that passes the exports on and loads another mod's DLL is shared, so [the diplomacy DLL](../../roadmap/phase-4/dll-diplomacy.md) and the plugin add only their own hooks.

The repo holds the names and ordinals of the game DLL's exports in `exports.txt`, and CMake generates the rest from it. For each function that a hook needs, it holds the size and a hash of the bytes, not the bytes.

The build writes both DLLs to `Binaries/Win64/` in the mod's folder, and git ignores them.

The SQL that names our DLL is `SentientSystemsAgents_GameCore.sql`, beside the DLL's source. The build deletes the mod's copy in `Data/` first. It copies the SQL there again only on Windows, once the DLL is built and its tests pass. Git ignores the copy.

So a checkout that wasn't built, or whose last build failed, has no SQL and [plays on the game's own DLL](../../findings/dll/loading.md#when-the-dll-cant-work).

MSVC builds the DLL on Windows, and MinGW-w64 builds the same DLL on macOS and Linux. The DLL that ships is the one from MSVC.

CI builds the DLLs on each system with warnings as errors, and runs the tests that need no game on Windows, for both compilers. The game's own DLL can't be in CI, because the repo holds none of Firaxis's files. The tests use a small DLL with the same exports in its place.

## Failures

- **The game's DLL isn't where it should be.** Ours refuses to load, and the game [goes back to the main menu](../../findings/dll/loading.md#when-the-dll-cant-work).
- **The game's DLL is there and doesn't load.** By then the game is already calling ours, so nothing can go back. A message says so, and the game closes.
- **Another mod's DLL can't be found or loaded.** Ours logs why, and plays on the game's own. It turns off the message box that Windows shows for a damaged DLL, because the box would hold the game until a click. That mod's DLL then does nothing in the game.
- **The game's DLL lacks an export.** The game shouldn't call an export that an update dropped. If it does, the call returns 0.

## Log

The DLL adds a line to `SentientSystemsDll.log`, in the game's `Logs` folder, when it loads the game's DLL or another mod's, and at each failure. If the file can't be opened, the game plays on with no log.

## Decisions

| Decision | Reason |
| --- | --- |
| C++, not Rust | The hooks that the tests proved are C++, and so is MinHook. A rewrite would need every test again |
| MinHook, not another library or our own code | It is small, its license allows it, and [the tests in the game](../../findings/dll/README.md) used it. Another library would need them again, and our own code would have to move the game's instructions safely |
| A build on macOS and Linux too, with MinGW-w64 | People can work on the DLL from any system. MinGW-w64 is in Homebrew and in the Linux package managers, while Microsoft's compiler runs only on Windows |
| MSVC for the DLL that ships | The tests in the game used it. One compiler for the releases means that a bug report is about the same code |
| The mod has the SQL only after a build that passed | SQL that names a missing DLL [stops every new Gathering Storm game](../../findings/dll/loading.md#when-the-dll-cant-work), with a message that doesn't name the mod |
| Only a build on Windows writes the SQL | The macOS and Linux games can't load the DLL, and SQL that names it [may stop every game there](../../tech-debt/macos-linux-releases.md#now) |
| Without another mod's DLL, the game plays on | The player may not need that mod's DLL, and a stop would name neither mod |
| The DLL is in the agent players mod | Only agents in human seats need it |
| The hooks do nothing until the mod turns them on | The DLL loads in ordinary games too, and a bug there would hurt a player who isn't using agents |
| One status for all the hooks | A local game needs every one of them |
| The message in game has no way to play on | The first AI deal to an agent would [stop the round for good](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) |
