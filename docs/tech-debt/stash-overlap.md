# Overlapping stash reads

The core mod keeps one stash, so two reads through it at the same time can get each other's JSON.

This debt blocks running several agents in one game in [phase 4](../roadmap/phase-4/README.md). Nothing triggers it today.

## Now

- `readStash` in `packages/core/bridge/src/stash.ts` runs `SentientSystems_Stash(call)`, then one `SentientSystems_PrintPiece(n)` command for each piece. The [stash](../design/core/mod/json.md) is described there.
- `SentientSystems_Stash` in `packages/core/mod/Scripts/SentientSystemsCore_Json.lua` keeps the pieces in one local `stash`, which each call replaces.
- `TunerClient` in `src/tuner/client.ts` runs one command at a time, but each command is its own request, so another read's commands can run between the build and the pieces.
- If read B's `SentientSystems_Stash` runs between read A's build and A's last piece, A gets B's pieces, and its schema check fails or, if the schemas match, it returns B's data.
- Today one agent calls its tools one at a time, and Claude Code calls the tools of `--mcp` one at a time, so no two reads overlap. A client that calls tools in parallel, or two agents in one game, would.

## Proposal

Run each `readStash` call, from the build to its last piece, through one promise chain in `stash.ts`, so the next read starts only after the last one ends. A failed read must not stop the chain, as `enqueue` in `client.ts` already handles for commands.

## Questions

- Does the chain belong in `stash.ts`, or in `TunerClient` as a call that runs several commands in a row?
- Does a read that times out keep the chain waiting? The tuner timeout in `client.ts` ends it, so a stuck read holds the chain for at most 10 seconds for each command.

## Done when

Two `readStash` calls started together each get their own JSON, and a test with the fake game covers it.
