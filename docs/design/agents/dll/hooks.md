# DLL hooks

What the hooks of the diplomacy DLL do, when they act, and how Lua reads that they are on. Part of [our DLL](README.md).

## Diplomacy DLL

It lets an agent [denounce any player during your turn](../../../findings/actions/diplomacy/denouncements.md#why-the-game-drops-it), with no switch. One hook notes that Lua sends a denouncement, and another passes the game's check on `GAME_MODE` only then.

It holds only diplomacy actions that need a DLL: denouncements now, and any that [phase 6](../../../roadmap/phase-6/README.md) finds.

It passes every call on to the game's own DLL, and loads another mod's DLL.

## When they act

The game loads the DLL in every Gathering Storm game while the mod is on, ordinary games included. The hooks are always on. They change the game's answer only while Lua sends a denouncement, and every other call passes through.

## Status

Lua reads the status with `DiplomacyManager.SendAction`, a call that the game has already, and [an action type that doesn't exist](../../../findings/actions/diplomacy/denouncements.md#the-send-function). Our hook answers true. Without it, the game answers false.

`UI/SentientSystemsAgents_DllStatus.lua` in the agent players mod reads it before each denouncement. The action type there has to match `src/diplomacy.h` in the DLL.

When the hooks are off, the denounce tool [holds the denouncement](../../core/mod/actions/denounce.md#when-it-goes-out) until the agent's switch. No message comes up, because the game plays on without them.

## Decisions

| Decision | Reason |
| --- | --- |
| No game needs the DLL | A game update or [another DLL mod](../../../findings/dll/other-mods.md) can keep it out, and only Gathering Storm loads it. So it only makes a game better |
| No DLL for local games | A hook can deliver [an AI's requests](../../../findings/dll/ai-requests/hook.md) and [deals](../../../findings/dll/human-deals.md) to agents there, but [a hosted game's mode](../../../findings/tuner/local-game-mode.md) does it from Lua |
| The DLL is in the agent players mod | Only agents in human seats need it |
