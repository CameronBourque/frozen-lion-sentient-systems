# Code comments moved to the design docs

The code carries long comments that explain how and why it works, and the design docs explain the same things, so a change edits both. The explanations move to the design docs, and the comments shrink to a file header with a link.

This debt blocks no phase or step. Change the rules first, so new code follows them, then move each area's comments after its other debts here land, so no comment moves twice.

## Now

- [rules/code/comments.md](../rules/code/comments.md) asks for a header on each file, a comment for each reason or case the code doesn't show, and a comment above a function that is hard to read. Lint checks the header and block rules, as [rules/code/lint.md](../rules/code/lint.md) says.
- On 2026-12-16, full-line comments were 2,613 of 16,834 lines in `packages/core/bridge/src`, 2,488 of 16,024 in `packages/core/mod/Scripts`, and 284 of 2,345 in `packages/core/app/ui/src`.
- Some comments are paragraphs of design. The comment above the `Control` interface in `packages/core/bridge/src/control/runs.ts` is 22 lines and repeats [design/core/bridge-window/control/runs.md](../design/core/bridge-window/control/runs.md).
- The design docs name functions and repeat what they do, so a rename or a moved step edits the docs too. On 2026-12-16, docs were 9 of the 27 files in #342 and 17 of the 40 files in #311.

## Proposal

Each fact gets one home, in the design docs:

- **Code.** A file keeps a header of one to three lines that says its job and links its design doc. A comment stays only on a line whose reason a reader can't find from the doc, such as a game quirk that a finding records, with a link to that finding.
- **Design docs.** A design doc explains the part's behavior, its rules, and the `## Decisions` table, by concept. It names a file or an entry function, not each helper, so a refactor inside a file leaves the doc alone.
- **Pruning.** Cut doc text that repeats the code's names step by step, the counts that go stale, and details that only one helper uses.

Change [rules/code/comments.md](../rules/code/comments.md), [rules/code/lint.md](../rules/code/lint.md), and [rules/docs.md](../rules/docs.md) to match. Then move the comments one area at a time, each in its own commit, starting with `packages/core/bridge/src/control/`.

## Questions

- Does lint fail a comment block over a set number of lines, so long comments don't come back? A limit of three lines would match the header rule.
- Do the Lua files keep more comments than the TypeScript files, since the game's API quirks sit on single lines of Lua?
- Do test files follow the same rule, or keep a comment on each case that names the behaviour it checks?

## Done when

The rules say where an explanation lives, lint checks the comment length, each source file's comments are its header and the lines that link a finding, and each design doc names files and entry functions only.
