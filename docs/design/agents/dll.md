# Our DLLs

The two DLLs of the agent players mod: the diplomacy DLL, which works in every game, and the local game DLL, which a [local game](slot-type/game-modes.md#local) needs. How each hook was found is in the [DLL findings](../../findings/dll/README.md).

The diplomacy DLL loads and checks the game's code, but has no hooks yet, and the local game DLL isn't built. The [roadmap](../../roadmap/phase-4/README.md#steps) has the steps.

## What it does

### Diplomacy DLL

It lets an agent [denounce any player during your turn](../../findings/actions/diplomacy/denouncements.md#why-the-game-drops-it), with no switch. It holds only diplomacy actions that need a DLL: denouncements now, and any that [phase 6](../../roadmap/phase-6/README.md) finds.

It is also the DLL that the game loads. It passes every call on to the game's own DLL, and loads another mod's DLL and the local game DLL.

### Local game DLL

In a local game, the game delivers no request or deal to a player who isn't the local player, and [the round stops](../../findings/dll/ai-requests/hook.md#why-the-round-stops). The hooks make it send a notification, as a hosted game does.

| Hooks | Finding |
| --- | --- |
| An AI's request to an agent becomes a notification, and the round goes on | [hook.md](../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on) |
| A request that the game would replace or refuse is kept | [keeping.md](../../findings/dll/ai-requests/keeping.md) |
| A deal between two human seats reaches its receiver | [human-deals.md](../../findings/dll/human-deals.md#the-hook-that-delivers-it) |

It is optional. Its hooks are the ones likely to conflict with another mod, such as [one that blocks the AIs' requests](../../findings/dll/other-mods.md#a-mod-that-blocks-ai-diplomacy). When it is disabled, missing, or can't add its hooks, the diplomacy DLL still works.

## When it acts

The game loads the diplomacy DLL in every Gathering Storm game while the mod is on, ordinary games included.

- **The diplomacy hooks are always on.** They change the game's answer only while Lua sends a denouncement. Every other call passes through.
- **The local game hooks wait for a switch.** They pass every call through until the agent players mod turns them on, and it does that only in a local game with agents. They turn off again when the game ends. No test has used such a switch yet.

## Status

Lua reads the status of each DLL with a call that the game has already, and numbers that no player has. Without our hook, the game answers false.

| DLL | Call |
| --- | --- |
| Diplomacy | `DiplomacyManager.SendAction`, with [an action type that doesn't exist](../../findings/actions/diplomacy/denouncements.md#the-send-function) |
| Local game | `DealManager.HasPendingDeal`. See [status.md](../../findings/dll/status.md#whether-our-hooks-are-on). A second pair of numbers is the switch |

When the diplomacy hooks are off, the denounce tool [holds the denouncement](../core/mod/actions/denounce.md#when-it-goes-out) until the agent's switch. No message comes up, because the game plays on without them.

## Two ways in

The mod holds each DLL's hooks twice:

- **Through the DLL that the game loads.** The mod's data names the diplomacy DLL in [the `GameCores` row](../../findings/dll/loading.md#how-the-game-picks-the-dll). The SQL [saves the old row](../../findings/dll/chaining.md#finding-the-old-row) first, so our DLL can load the DLL that another mod named there.

  The game's DLL loads first, then the other mod's. Each export goes to the other mod's DLL when it has one, and to the game's otherwise.

  Our hooks go in after `DllCreateGameContext` returns, because another mod may add its own inside that call. The diplomacy hooks go in first. Then the diplomacy DLL loads the local game DLL, which adds its hooks last.
- **As two plugins of Civ6DllLoader.** That loader [ignores the row](../../findings/dll/loader-plugin.md#both-ways-in-one-mod) while a gameplay plugin is on. It refuses a second hook on a function, so a plugin that can't add a hook gives up all of its own. The other plugin stays on.

The two DLLs hook no function in common, so a conflict on one function can stop only one of them.

## Hooks

Each DLL has one list of the functions that its hooks replace or depend on. Each entry holds the function's place, its size, and a hash of its code.

- **It checks the whole list first.** It reads each function from the game's file, because another mod may have changed the code in memory. When one hash differs, the DLL hooks nothing, and the log gives the hash that it found.
- **All the hooks go in, or none.** When MinHook fails on one, the DLL takes out the others.
- **They come out when the DLL unloads,** all at once. The game loads the DLL again for the next game. Another mod can [keep the game's DLL loaded](../../findings/dll/chaining.md#beside-dedesync) in between, and a hook left there would call code that is gone.

## When the hooks aren't on

A local game can't run without the hooks of the local game DLL. Lua can read the status only in game, because the game loads the DLL as a game starts. So there are two checks:

- **In the lobby.** Before a local game, it checks that the game's version is one that the local game DLL knows. If not, it doesn't start the game, and says that the mod needs an update.
- **In game.** After each start and load of a local game with agents, the agent players mod reads the status before your first turn. If the hooks aren't on, a message says why, and its only button exits to the main menu.

| What Lua finds | What the message says |
| --- | --- |
| The row names another mod's DLL | The name of that mod, and to turn it off |
| Our row, and a `DllLoader` table | A plugin of Civ6DllLoader blocked ours. Its log, `Civ6DllLoader_Loader.log`, names the plugin |
| Our row, and no `DllLoader` table | The game's files aren't a version that the mod knows |

## Code

The source is C++ in `packages/agents/dll/`. It uses [MinHook](https://github.com/TsudaKageyu/minhook) to add the hooks, and no code from another Civ VI mod.

**The mod is all that a user installs.** The build compiles MinHook and Microsoft's C++ runtime into each DLL, and the diplomacy DLL reads databases with the SQLite that Windows has.

MinHook's source is in the repo at [a pinned version](../../rules/code/cpp.md), and the build copies its license next to the DLLs, as `MinHook-LICENSE.txt`.

Only the diplomacy DLL holds the code that passes the exports on and loads other DLLs. The code that checks the game's bytes, adds hooks, and writes the log is shared by both DLLs and their plugins, which add only their own hooks.

The repo holds the names and ordinals of the game DLL's exports in `exports.txt`, and CMake generates the rest from it. It holds no bytes of the game's code, only [the hashes](#hooks).

The build writes the DLLs to `Binaries/Win64/` in the mod's folder, and git ignores them.

The SQL that names the diplomacy DLL is `SentientSystemsAgents_GameCore.sql`, beside the DLL's source. The build deletes the mod's copy in `Data/` first. It copies the SQL there again only on Windows, once the DLLs are built and their tests pass. Git ignores the copy.

So a checkout that wasn't built, or whose last build failed, has no SQL and [plays on the game's own DLL](../../findings/dll/loading.md#when-the-dll-cant-work).

MSVC builds the DLLs on Windows, and MinGW-w64 builds the same ones on macOS and Linux. The DLLs that ship are the ones from MSVC.

CI builds the DLLs on each system with warnings as errors, and runs the tests that need no game on Windows, for both compilers. The game's own DLL can't be in CI, because the repo holds none of Firaxis's files. The tests use a small DLL with the same exports in its place.

## Failures

- **The game's DLL isn't where it should be.** Ours refuses to load, and the game [goes back to the main menu](../../findings/dll/loading.md#when-the-dll-cant-work).
- **The game's DLL is there and doesn't load.** By then the game is already calling ours, so nothing can go back. A message says so, and the game closes.
- **Another mod's DLL can't be found or loaded.** Ours logs why, and plays on the game's own. It turns off the message box that Windows shows for a damaged DLL, because the box would hold the game until a click. That mod's DLL then does nothing in the game.
- **The local game DLL can't be found, or can't add its hooks.** The diplomacy DLL logs why and works on. Only a local game with agents can't run.
- **The game's DLL lacks an export.** The game shouldn't call an export that an update dropped. If it does, the call returns 0.

## Log

Both DLLs add lines to `SentientSystemsDll.log`, in the game's `Logs` folder, when they load a DLL, when their hooks go in, and at each failure. If the file can't be opened, the game plays on with no log.

## Open questions

- How is the local game DLL disabled: by itself when it finds a conflict, with a setting, or both? What does the message in game say then? Decide in [the step that builds it](../../roadmap/phase-4/dll-ai-requests.md).

## Decisions

| Decision | Reason |
| --- | --- |
| Two DLLs, not one | The diplomacy hooks have to work in every game. The local game hooks are more likely to conflict with another mod, so they can be disabled alone. Under Civ6DllLoader, a plugin that gives up loses only its own hooks |
| The game loads the diplomacy DLL, which loads the local game DLL | The row names one DLL, so it names the one that always works. The local game DLL then needs no SQL or exports of its own |
| The DLLs hook no function in common, and each has its own status | Civ6DllLoader lets only one plugin hook a function. A shared status hook would turn both off |
| All the hooks come out at once, never one alone | MinHook 1.3.4 has [a bug](https://github.com/TsudaKageyu/minhook/commit/3fc9809) that can crash a thread inside a hook that is turned off alone |
| The hash is FNV-1a | It finds a changed function in a few lines of code. It can't stop a forgery, but no one gains from one here |
| C++, not Rust | The hooks that the tests proved are C++, and so is MinHook. A rewrite would need every test again |
| MinHook, not another library or our own code | It is small, its license allows it, and [the tests in the game](../../findings/dll/README.md) used it. Another library would need them again, and our own code would have to move the game's instructions safely |
| A build on macOS and Linux too, with MinGW-w64 | People can work on the DLL from any system. MinGW-w64 is in Homebrew and in the Linux package managers, while Microsoft's compiler runs only on Windows |
| MSVC for the DLL that ships | The tests in the game used it. One compiler for the releases means that a bug report is about the same code |
| The mod has the SQL only after a build that passed | SQL that names a missing DLL [stops every new Gathering Storm game](../../findings/dll/loading.md#when-the-dll-cant-work), with a message that doesn't name the mod |
| Only a build on Windows writes the SQL | The macOS and Linux games can't load the DLL, and SQL that names it [may stop every game there](../../tech-debt/macos-linux-releases.md#now) |
| Without another mod's DLL, the game plays on | The player may not need that mod's DLL, and a stop would name neither mod |
| The DLLs are in the agent players mod | Only agents in human seats need them |
| The local game hooks do nothing until the mod turns them on | That DLL loads in ordinary games too, and a bug there would hurt a player who isn't using agents |
| One status for all the local game hooks | A local game needs every one of them |
| The message in game has no way to play on | The first AI deal to an agent would [stop the round for good](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) |
