# Decision tools read all memory

`record_decision` and `record_result` read the plan and the whole journal to get the decision records.

This debt blocks no phase or step. Pick it up when the journal of a full game makes the memory tools slow.

## Now

- `readDecisions` in `packages/core/bridge/src/mcp/memory-tools.ts` calls `readMemory` in `src/memory/store.ts` and keeps only `memory.decisions`.
- `readMemory` reads and parses `plan.md`, `journal.md`, and `decisions.jsonl`. The journal grows by one entry for each `add_journal_entry` for the whole game.
- `readFile` in `store.ts` moves a file it can't read aside. So a `record_decision` call moves an unreadable `plan.md` or `journal.md` aside and logs `memory_unreadable`, though the tool doesn't use either file.
- The [memory design](../design/memory.md) describes the three files.

## Proposal

Export a `readDecisions(folder, now)` from `store.ts` that reads only `decisions.jsonl`, with the same warning and move aside for that file. `memory-tools.ts` calls it in place of `readMemory`.

## Questions

- Does `readMemory` call the new function for its decisions, so the two reads can't drift apart?

## Done when

`record_decision` and `record_result` read only `decisions.jsonl`, and a test checks that an unreadable `journal.md` stays in place after `record_decision`.
