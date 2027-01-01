# DLL hooks

What the hooks of each DLL do, when they act, how Lua reads that they are on, and what you read when they aren't. Part of [our DLLs](README.md).

## Diplomacy DLL

It lets an agent [denounce any player during your turn](../../../findings/actions/diplomacy/denouncements.md#why-the-game-drops-it), with no switch. One hook notes that Lua sends a denouncement, and another passes the game's check on `GAME_MODE` only then.

It holds only diplomacy actions that need a DLL: denouncements now, and any that [phase 6](../../../roadmap/phase-6/README.md) finds.

It is also the DLL that the game loads. It passes every call on to the game's own DLL, and loads another mod's DLL. When Lua asks for it, it [loads the local game DLL](loading.md#the-local-game-dll) too.

## Local game DLL

In a local game, the game delivers no request or deal to a player who isn't the local player, and [the round stops](../../../findings/dll/ai-requests/hook.md#why-the-round-stops). The hooks make it send a notification, as a hosted game does.

| Hooks | Finding |
| --- | --- |
| An AI's request to an agent becomes a notification, and the round goes on | [hook.md](../../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on) |
| A request that the game would replace with one of another type is kept | [keeping.md](../../../findings/dll/ai-requests/keeping.md#a-replaced-notification) |
| A request from an AI that the game would refuse is held until the open session closes | [keeping.md](../../../findings/dll/ai-requests/keeping.md#a-refused-request) |
| A deal, a peace offer, a war, or a denouncement between two human seats reaches its receiver | [human-deals.md](../../../findings/dll/human-deals.md#the-hook-that-delivers-it) |

Its hooks are the ones likely to conflict with another mod, such as [one that blocks the AIs' requests](../../../findings/dll/other-mods.md#a-mod-that-blocks-ai-diplomacy). No other game loads it, so it needs no setting to turn it off. When it is missing or can't add its hooks, the diplomacy DLL still works.

## When they act

The game loads the diplomacy DLL in every Gathering Storm game while the mod is on, ordinary games included.

- **The diplomacy hooks are always on.** They change the game's answer only while Lua sends a denouncement. Every other call passes through.
- **The local game hooks are in every [local game](../slot-type/game-modes.md#local), and in no other.** The agent players mod asks for them as its UI script loads, at each start and load, before the first turn event. They come out when the game ends, with the DLL.

  A local game is one with the lobby's marks that isn't multiplayer. `SentientSystems_IsLocalGame()` checks both, so an ordinary single-player game never asks.

## Status

Lua reads the status of each DLL with `DiplomacyManager.SendAction`, a call that the game has already, and [an action type that doesn't exist](../../../findings/actions/diplomacy/denouncements.md#the-send-function). Without our hook on it, the game answers false.

Each DLL has an action type of its own:

| DLL | What its action type does |
| --- | --- |
| Diplomacy | Answers true |
| Local game | Loads the local game DLL, and answers whether its hooks are on. A repeated call only answers |

`UI/SentientSystemsAgents_DllStatus.lua` in the agent players mod reads the diplomacy status before each denouncement.

`SentientSystems_AddLocalGameHooks()` there asks for the local game DLL. `SentientSystemsAgents_UI.lua` calls it and prints the answer to `Lua.log`. The action types in that file have to match `src/diplomacy.h` in the DLL.

When the diplomacy hooks are off, the denounce tool [holds the denouncement](../../core/mod/actions/denounce.md#when-it-goes-out) until the agent's switch. No message comes up, because the game plays on without them.

## When the hooks aren't on

A local game with a second human seat, an agent's or a person's, can't run without the hooks of the local game DLL. With only you and the native AI, it plays on without them, and no message comes up.

The mod starts a local game only when it [can't host a game](../slot-type/game-modes.md#local), so a player who is online never needs them. The message below is for a player who is offline.

Lua can read the status only in game, because the game loads the DLL as a game starts. So there are two checks:

- **In the lobby.** When Civ VI refuses to host a new game with a second human seat, `SentientSystemsAgents_LocalGameCheck.lua` checks the version and the ruleset. If one is wrong, no game starts, and a message says what to do. The setup stays.
  - **The version** has to be the one that the [DLL's hashes](loading.md#hook-check) match. If not, the mod needs an update.
  - **The ruleset** has to be Gathering Storm, because the game loads our DLL [with no other](../../../findings/dll/loading.md#what-we-know-now).
- **In game.** After each start and load of a local game, the agent players mod asks for the hooks before your first turn. If the answer is false and the game has a second human seat, a message says why, and its only button exits to the main menu.

The lobby checks no load, because only the loaded game shows its seats. The check in game covers it.

| What Lua finds | What the message says |
| --- | --- |
| The row names another mod's DLL | The name of that mod, and to turn it off |
| Our row, and a `DllLoader` table | Another mod's plugin for Civ6DllLoader may have kept our DLL out, and to turn that mod off. The loader's log, `Civ6DllLoader_Loader.log`, names the plugin |
| Our row, and no `DllLoader` table | The game's files aren't a version that the mod knows |

Each message also says that a hosted game works without the DLL, once Steam and the 2K account are connected.

## Decisions

| Decision | Reason |
| --- | --- |
| Two DLLs, not one | The diplomacy hooks have to work in every game. The local game hooks are more likely to conflict with another mod, so only the games that need them load them. |
| The DLLs hook no function in common, and each has its own status | A function that a game update or another mod changed then stops only one of them. A shared status couldn't say which |
| The DLLs are in the agent players mod | Only agents in human seats need them |
| The local game DLL loads when Lua asks, not in every game with its hooks off | A bug or a conflict in it can't hurt a player who isn't in a local game. Its hooks also go in after those of most other mods, and [a hook on top of ours can stop the round](../../../findings/dll/other-mods.md#hooks-on-the-same-functions) |
| No setting turns off the local game DLL | It loads only in a local game, and one with a second human seat can't run without it |
| Every local game asks for it, whatever its seats | One rule covers agents and a second person. A local game runs only when a hosted one can't, so few games ask |
| The local game DLL loads through a diplomacy hook, not one of its own | It isn't loaded yet when Lua asks. So a local game can't run when the diplomacy hooks are off, but a game update is the likely cause, and it would probably stop both DLLs |
| The lobby checks after a refused host, not as you change a setting | A hosted game runs with any version and ruleset, and Civ VI [can still host after a drop](../../../findings/tuner/multiplayer.md#hosted-from-the-tuner-with-two-humans). Only the refusal says that a local game is next |
| The lobby compares the version's text, not the game's files | Lua can't read the files. The DLL still checks its hashes in game |
| One status for all the local game hooks | A local game with a second human seat needs every one of them |
| With only you and the native AI, a local game plays on without the hooks | You are always the local player there, so the game delivers every request to you |
| The message in game has no way to play on | The first AI deal to an agent would [stop the round for good](../../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play) |
