# Counts in docs

Docs state how many of something the repo holds, such as debts, providers, or tests, so a change elsewhere leaves the count wrong until someone finds it.

This debt blocks no phase or step. Pick it up before the docs grow further, because every new count adds to the sweep.

## Now

- [writing.md](../rules/writing.md#principles) forbids counts of what the repo holds, and says which numbers stay. The docs written before that rule still hold such counts.
- Counts of things the repo lists appear across the docs, such as "one of the CI speed debts" with its total, "the six hops" in `docs/design/architecture.md`, "The three mods" in `docs/design/distribution.md`, "All three providers" in `docs/design/core/run-modes.md`, and test totals in debt files.
- Fixing the Lua test loads debt meant editing `ci-test-jobs.md` and `ci-lua-cache.md` only to lower their count of CI speed debts.

## Proposal

Sweep the docs for counts the writing.md rule forbids, one area per commit.

`scripts/check-docs/` gets no count check. On 2026-12-03, a search of `docs/` for a number word after "the", "all", or "one of the" found 138 hits in 79 files, and most were game facts or a finding's evidence, which the rule keeps.

## Tasks

1. Sweep `docs/design/`, `docs/rules/`, `docs/overview.md`, `docs/glossary.md`, `AGENTS.md`, and the package READMEs for counts the rule forbids. Link to the list or name the things in place of each count.
2. Sweep `docs/roadmap/` and `docs/tech-debt/` the same way, including the totals of CI speed debts and of tests.
3. Sweep `docs/findings/` the same way. Then delete this file and its row in the [tech-debt index](README.md).

## Done when

The docs have no counts the writing.md rule forbids, and `npm run check-docs` passes.
