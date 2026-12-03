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

Add a rule to writing.md: don't state how many of something the repo holds. Link to the list, or name the thing. Keep measured numbers with their date, limits that rules set, and counts in a finding's evidence.

Don't swap a count for a vague word such as "a few", which carries no more and still goes stale.

Change the docs.md debt rule to "paths and measurements", and narrow the writing.md count rule to measurements and line numbers.

Then sweep the docs for counts the rule forbids, as a second commit.

## Questions

- Does a count of a fixed set outside the repo, such as the game's appeal levels, stay? It changes only when the game does.
- Can `scripts/check-docs/` flag the common shapes, such as "one of" a number, without too many false hits? The sweep shows how often each shape appears.

## Done when

writing.md and docs.md hold the rule, the docs have no counts it forbids, and `npm run check-docs` passes.
