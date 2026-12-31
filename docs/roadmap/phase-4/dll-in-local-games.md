# DLL in local games

Ask for the local game DLL in each local game with agents, and check both DLLs together. Part of [phase 4](README.md).

## Tasks

1. **Request.** After each start and load of a local game with agents, [ask for the DLL](../../design/agents/dll/hooks.md#status) before the first turn event. Until then, only the tuner asks for it. Commit: `feat(agents): load the local game DLL in local games`.
2. **Both DLLs.** Play a hosted game and a local one with both. Then give the local game DLL one wrong hash, and check that only its hooks stay out. Commit: `docs: test both DLLs in one game`.

## Done when

In a local game with agents, the answer is true after a start and after a load. In an ordinary game and in a hosted one, the log shows no local game DLL.

An agent's denouncement goes out at once in each of these games, and also when a wrong hash keeps the local game hooks out.

## Record

- [findings/dll/status.md](../../findings/dll/status.md): the answer to Lua, and both DLLs in one game.
- [design/agents/dll/hooks.md](../../design/agents/dll/hooks.md#when-they-act): when the mod asks for the DLL, as built.
