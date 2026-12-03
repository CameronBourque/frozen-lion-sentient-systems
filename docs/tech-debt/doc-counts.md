# Counts in docs

Docs state how many of something the repo holds, such as debts, providers, or tests, so a change elsewhere leaves the count wrong until someone finds it.

This debt blocks no phase or step. Pick it up before the docs grow further, because every new count adds to the sweep.

## Now

- [writing.md](../rules/writing.md#principles) forbids counts of what the repo holds, and says which numbers stay. The docs outside `docs/findings/` follow it. The findings, written before the rule, may still hold such counts.
- Fixing the Lua test loads debt meant editing `ci-test-jobs.md` and `ci-lua-cache.md` only to lower their count of CI speed debts.

## Proposal

Sweep `docs/findings/` for counts the writing.md rule forbids.

`scripts/check-docs/` gets no count check. On 2026-12-03, a search of `docs/` for a number word after "the", "all", or "one of the" found 138 hits in 79 files, and most were game facts or a finding's evidence, which the rule keeps.

## Tasks

1. Sweep `docs/findings/` for counts the rule forbids. Link to the list or name the things in place of each count. Then delete this file and its row in the [tech-debt index](README.md).

## Done when

The docs have no counts the writing.md rule forbids, and `npm run check-docs` passes.
