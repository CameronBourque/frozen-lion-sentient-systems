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

- **The DLL that the game loads.** The mod's data names it in [the `GameCores` row](../../findings/dll/loading.md#how-the-game-picks-the-dll). It loads [the DLL that another mod named there](../../findings/dll/chaining.md), and adds our hooks last.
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

The source is C++ in `packages/agents/dll/`. It uses [MinHook](https://github.com/TsudaKageyu/minhook), whose BSD license ships with it, and no code from another Civ VI mod.

The build writes both DLLs to `Binaries/Win64/` in the mod's folder, which git ignores. CI builds them on Windows with warnings as errors, and runs the tests of the code that needs no game. The game's own DLL can't be in CI, because the repo holds none of Firaxis's files.

## Decisions

| Decision | Reason |
| --- | --- |
| C++, not Rust | The hooks that the tests proved are C++, and so is MinHook. A rewrite would need every test again |
| The DLL is in the agent players mod | Only agents in human seats need it |
| The hooks do nothing until the mod turns them on | The DLL loads in ordinary games too, and a bug there would hurt a player who isn't using agents |
| One status for all the hooks | A local game needs every one of them |
| The message in game has no way to play on | The first AI deal to an agent would [stop the round for good](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) |
