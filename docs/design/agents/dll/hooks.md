# DLL hooks

What the hooks of each DLL do, when they act, and how Lua reads that they are on. Part of [our DLLs](README.md).

## Diplomacy DLL

It lets an agent [denounce any player during your turn](../../../findings/actions/diplomacy/denouncements.md#why-the-game-drops-it), with no switch. One hook notes that Lua sends a denouncement, and another passes the game's check on `GAME_MODE` only then.

It holds only diplomacy actions that need a DLL: denouncements now, and any that [phase 6](../../../roadmap/phase-6/README.md) finds.

It is also the DLL that the game loads. It passes every call on to the game's own DLL, and loads another mod's DLL. When Lua asks for it, it [loads the local game DLL](loading.md#the-local-game-dll) too.

## Local game DLL

No game loads it now, because a local game [takes a hosted game's mode](../slot-type/game-modes.md#local) instead, and the game then delivers everything itself. The [roadmap](../../../roadmap/phase-4/local-game.md#tasks) takes it out next. Its hooks make a game in single-player mode send the same notifications:

| Hooks | Finding |
| --- | --- |
| An AI's request to an agent becomes a notification, and the round goes on | [hook.md](../../../findings/dll/ai-requests/hook.md#a-hook-that-lets-the-round-go-on) |
| A request that the game would replace with one of another type is kept | [keeping.md](../../../findings/dll/ai-requests/keeping.md#a-replaced-notification) |
| A request from an AI that the game would refuse is held until the open session closes | [keeping.md](../../../findings/dll/ai-requests/keeping.md#a-refused-request) |
| A deal, a peace offer, a war, or a denouncement between two human seats reaches its receiver | [human-deals.md](../../../findings/dll/human-deals.md#the-hook-that-delivers-it) |

## When they act

The game loads the diplomacy DLL in every Gathering Storm game while the mod is on, ordinary games included.

- **The diplomacy hooks are always on.** They change the game's answer only while Lua sends a denouncement. Every other call passes through.
- **The local game hooks never are.** They wait for a call from Lua that no script makes.

## Status

Lua reads the status of each DLL with `DiplomacyManager.SendAction`, a call that the game has already, and [an action type that doesn't exist](../../../findings/actions/diplomacy/denouncements.md#the-send-function). Without our hook on it, the game answers false.

Each DLL has an action type of its own:

| DLL | What its action type does |
| --- | --- |
| Diplomacy | Answers true |
| Local game | Loads the local game DLL, and answers whether its hooks are on. A repeated call only answers |

`UI/SentientSystemsAgents_DllStatus.lua` in the agent players mod reads the diplomacy status before each denouncement.

The action types have to match `src/diplomacy.h` in the DLL.

When the diplomacy hooks are off, the denounce tool [holds the denouncement](../../core/mod/actions/denounce.md#when-it-goes-out) until the agent's switch. No message comes up, because the game plays on without them.

## Decisions

| Decision | Reason |
| --- | --- |
| Two DLLs, not one | The diplomacy hooks have to work in every game. The local game hooks are more likely to conflict with another mod, so only the games that need them load them. |
| The DLLs hook no function in common, and each has its own status | A function that a game update or another mod changed then stops only one of them. A shared status couldn't say which |
| No game needs a DLL of ours | A game update or [another DLL mod](../../../findings/dll/other-mods.md) can keep ours out, and only Gathering Storm loads it. So a DLL only makes a game better |
| The DLLs are in the agent players mod | Only agents in human seats need them |
| The local game DLL loads when Lua asks, not in every game with its hooks off | A bug or a conflict in it can't hurt a player who isn't in a local game. Its hooks also go in after those of most other mods, and [a hook on top of ours can stop the round](../../../findings/dll/other-mods.md#hooks-on-the-same-functions) |
