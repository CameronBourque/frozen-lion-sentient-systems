# Code comments moved to the design docs

The code carries long comments that explain how and why it works, and the design docs explain the same things, so a change edits both. The explanations move to the design docs, and every comment shrinks to one line.

This debt blocks no phase or step. It covers every comment in the repo now, and the debts after it follow the rules it sets, so it doesn't wait for them.

## Now

- [rules/code/comments.md](../rules/code/comments.md) keeps every comment to one line, and [rules/docs.md](../rules/docs.md#design) keeps design docs to concepts and entry functions. Lint fails a comment block over one line, except in the files on its allow list, as [rules/code/lint.md](../rules/code/lint.md) says.
- On 2026-12-16, full-line comments were 2,613 of 16,834 lines in `packages/core/bridge/src`, 2,488 of 16,024 in `packages/core/mod/Scripts`, and 284 of 2,345 in `packages/core/app/ui/src`.
- On 2026-12-17, 620 files were on the allow list, about 2,420 comment blocks of two lines or more. Most files fail on their header alone, which runs two or three lines.
- Some comments are paragraphs of design. The comment above the `Control` interface in `packages/core/bridge/src/control/runs.ts` is 22 lines and repeats [design/core/bridge-window/control/runs.md](../design/core/bridge-window/control/runs.md).
- The design docs name functions and repeat what they do, so a rename or a moved step edits the docs too. On 2026-12-16, docs were 9 of the 27 files in #342 and 17 of the 40 files in #311.

## Proposal

Each fact gets one home, in the design docs. Every comment is one line, the header included:

- **Code.** A file's header is one line that links its design doc, with its job in a few words when the line has room. Any other comment is one line on a reason a reader can't find from the doc, such as a game quirk, with a link to its finding.
- **Design docs.** A design doc explains the part's behavior, its rules, and the `## Decisions` table, by concept. It names a file or an entry function, not each helper, so a refactor inside a file leaves the doc alone.
- **Pruning.** Cut doc text that repeats the code's names step by step, the counts that go stale, and details that only one helper uses.
- **Lua and tests.** Lua follows the same rule as TypeScript, since a quirk fits on one line with a link. A test's name says what it checks, so a test keeps a comment only for a quirk.
- **Lint.** Lint fails a comment block over one line, in every file it reads. Until each area moves, an allow list in `scripts/comment-rules/` names the files that skip the rule, and each move removes its files from the list.

## Tasks

1. Rewrite [rules/code/comments.md](../rules/code/comments.md) and the design file rules in [rules/docs.md](../rules/docs.md) to the one-line rule and the doc's scope above.
2. Set the comment limit to one line in `scripts/comment-rules/`, header included, with the allow list of every file that fails today. Drop the stray block rule, which a one-line limit makes moot. Update [rules/code/lint.md](../rules/code/lint.md).
3. Move the comments of `packages/core/bridge/src/control/` but `console/`, with its tests and design docs.
4. Move `packages/core/bridge/src/control/console/`, with its tests and design docs.
5. Move `packages/core/bridge/src/state/` and `choices/`, with their tests and design docs.
6. Move `packages/core/bridge/src/mcp/` and `model/`, with their tests and design docs.
7. Move `packages/core/bridge/src/agents/`, with its tests and design docs.
8. Move the bridge's plumbing in `packages/core/bridge/src/`: `tuner/`, `files/`, the events, the log, the config, `main.ts`, the stash, and the other shared files at the top of `src/`, with their tests and design docs.
9. Move the rest of `packages/core/bridge/`: `actions/`, `evaluation/`, `metrics/`, `preset/`, `trees/`, `lookup/`, `memory/`, `placement/`, the presets, the knowledge files, and `scripts/`, with their tests and design docs.
10. Move `packages/core/mod/Scripts/Actions/`, with its tests and design docs.
11. Move `packages/core/mod/Scripts/State/`, with its tests and design docs.
12. Move the rest of `packages/core/mod/`, with its tests and design docs.
13. Move `packages/core/app/`, with its tests and design docs.
14. Move `scripts/`, `eslint.config.js`, and the yml comments. Delete the allow list.

## Done when

The rules say where an explanation lives, lint fails any comment over one line with no allow list, and each design doc names files and entry functions only.
