# Counts in docs

Docs state how many of something the repo holds, such as debts, providers, or tests, so a change elsewhere leaves the count wrong until someone finds it.

This debt blocks no phase or step. Pick it up before the docs grow further, because every new count adds to the sweep.

## Now

- [writing.md](../rules/writing.md) asks for numbers in place of vague words, and says to make every count true at the commit that adds it. Nothing keeps a count true after that, and `scripts/check-docs/` doesn't check counts.
- [docs.md](../rules/docs.md#tech-debt) asks a debt's `## Now` for "paths and counts".
- Counts of things the repo lists appear across the docs, such as "one of the CI speed debts" with its total, "the six hops" in `docs/design/architecture.md`, "The three mods" in `docs/design/distribution.md`, "All three providers" in `docs/design/core/run-modes.md`, and test totals in debt files.
- Fixing the Lua test loads debt meant editing `ci-test-jobs.md` and `ci-lua-cache.md` only to lower their count of CI speed debts.
- Not every number is this kind. Measurements with a date, such as timings, sizes, and coverage, record a moment and don't go stale. Limits that rules set, such as the 98% coverage line, are the rule itself. Counts in a finding's evidence, such as the works a probe checked, describe one test.

## Proposal

Add a rule to writing.md that forbids counts of what the repo holds, then sweep the docs for them. Counts of a fixed set outside the repo, such as the game's appeal levels, stay, because they change only when the game does.

`scripts/check-docs/` gets no count check. On 2026-12-03, a search of `docs/` for a number word after "the", "all", or "one of the" found 138 hits in 79 files, and most were game facts or a finding's evidence, which the rule keeps.

## Tasks

1. Change the rules, as these items list:
   - Add a rule to [writing.md](../rules/writing.md): don't state how many of something the repo holds. Link to the list, or name the thing.
   - Have the rule keep measured numbers with their date, limits that rules set, counts in a finding's evidence, and counts of fixed sets outside the repo.
   - Have the rule forbid swapping a count for a vague word such as "a few", which carries no more and still goes stale.
   - Narrow the writing.md rule "Make every count, path, and line number true" to paths and line numbers, and change the docs.md debt rule to "paths and measurements".
2. Sweep `docs/design/`, `docs/rules/`, `docs/overview.md`, `docs/glossary.md`, `AGENTS.md`, and the package READMEs for counts the rule forbids. Link to the list or name the things in place of each count.
3. Sweep `docs/roadmap/` and `docs/tech-debt/` the same way, including the totals of CI speed debts and of tests.
4. Sweep `docs/findings/` the same way. Then delete this file and its row in the [tech-debt index](README.md).

## Done when

writing.md and docs.md hold the rule, the docs have no counts it forbids, and `npm run check-docs` passes.
