# Writes that replace a file

The memory store and the config file overwrite their files in place, so a crash during the write leaves half a file.

This debt blocks no phase or step. Pick it up with the next change to the memory store or the config file.

## Now

- `writePlan` and `setDecisionResult` in `packages/core/bridge/src/memory/store.ts` replace `plan.md` and `decisions.jsonl` with `fs.writeFileSync`.
- `saveModel` in `src/load-config.ts` replaces the config file the same way.
- A power cut or an operating system crash during one of these writes leaves part of the file. On the next read, `readFile` in `store.ts` moves a `decisions.jsonl` it can't parse aside, so the agent starts that game's decisions empty. A config file cut short stops the bridge at its next start.
- `save` in `src/model/sign-in/openai-tokens.ts` already writes a temporary file and renames it over the old one.
- The appends, `addJournalEntry` and `addDecision`, add a line at the end. A crash there cuts only the new line.

## Proposal

Add one helper that writes `<file>.tmp` and renames it over `<file>`, and use it in `writePlan`, `setDecisionResult`, `saveModel`, and `save`.

## Questions

- Where does the helper live, since the memory store, the config file, and the sign-in share it?
- On Windows, a rename over a file that another program holds open fails. Does the helper retry, or warn and keep the old file?

## Done when

Every write that replaces a whole file goes through the helper, and a test checks that a failed write leaves the old file whole.
