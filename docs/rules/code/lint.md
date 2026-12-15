# Lint

What `npm run lint` checks, and the scripts it runs. Part of the [code rules](README.md).

- `npm run lint` runs ESLint with the rules in `eslint.config.js`. It checks tabs, trailing spaces, and blank lines: one after a run of definitions, one before and after each block, and one before `return`.

  In the bridge window's page, `packages/core/app/ui/src/`, it refuses a `node:` import, and a value import from the bridge except the modules that `eslint.config.js` lists. A type import from the bridge is allowed. The [status summary](../../design/core/bridge-window/control/status-summary.md) says why.

  It also runs `scripts/lua-comments/`, which fails on a full-line Lua comment over 80 columns, counting a tab as 4 and a character as 1. ESLint can't read Lua, and the CI `lint` job has no Lua tool.
- It also runs `scripts/lua-patterns/`, which fails on a class such as `%a` in a pattern in the mods' Lua, outside their tests. It reads a string as a pattern when its line calls `find`, `match`, `gmatch`, or `gsub`, or sets a name with `pattern` in it.
- It also runs `scripts/test-only-exports/`, which fails on a value export in `packages/core/bridge/src/` that no other source file imports. Types don't count, because they only describe a public call.

  The bridge's scripts, the repo's scripts, the bridge window's page in `packages/core/app/ui/src/`, and `test/contract.test.ts` count as importers too. Other tests don't, so an export that only tests import fails.

  Some exports stay with no importer, each with its reason in the script's allow list:
  - `src/agents/prompt.ts`, which the agent loop will call,
  - `src/model/menu.ts`, whose parts `askMenu` splits from the terminal,
  - `layoutScreen` in `src/control/console/layout.ts`, which the full-screen console will draw.

  It reads imports with regexes, so it fails on a form it can't read. In `src/`, write each import on one line, use no dynamic `import()`, and export only declarations, with no `export { … }`, `export * from`, or `export default`.
- These scripts and `scripts/check-docs/` list and read the repo's files through `scripts/repo-files/`. Each entry file holds only its file patterns and its check. Lint runs each script with its own `node` call, so a failure names its script.
- Lint also checks these [comment rules](comments.md), in Lua and in TypeScript, from the shared code in `scripts/comment-rules/`. A broken rule fails the build.
  - A file header over three lines. The header is the first comment before any code, up to the first blank line.
  - A comment block of two or more lines with no code on the line after it. A block sits directly above the code it describes, so a blank line after it fails, and so does a header that goes on in a second block. A one-line comment can stand alone.
  - A line number, such as "line 12" or "lines 3 to 5".
  - "such as", "for example", or "for instance" followed by a quoted or code example.
  - A data shape: `{` followed by a quote, a quoted key before a colon, or a `{` around two or more bare names, such as the fields of a row.
  - These are heuristics, so a comment can opt out of the line number, example, JSON shape, and stray block rules by holding `comment-lint-ignore:` and a short reason. A marker with no reason skips nothing.

    It covers only its own comment line, or its own block for the stray block rule. The header and line width checks have no opt-out.
  - A path to a doc that doesn't exist, or a path with a `*` whose file does exist, as [docs.md](../docs.md#structure) describes. It has no opt-out, because a doc that isn't written yet takes a `*`. `scripts/yml-comments/` runs it on yml comments, because ESLint can't read yml.
  - Lint can't see a comment that restates the next line of code, or a data shape written as prose, such as the fields that a test fake reads from its data. Those stay with review.
