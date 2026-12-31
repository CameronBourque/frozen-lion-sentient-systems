# Lint

What `npm run lint` checks, and the scripts it runs. Part of the [code rules](README.md).

- `npm run lint` runs ESLint with the rules in `eslint.config.js`. It checks tabs, trailing spaces, and blank lines: one after a run of definitions, one before and after each block, and one before `return`.

  In the bridge window's page, `packages/core/app/ui/src/`, it refuses a `node:` import, and a value import from the bridge except the views and the modules in `bundledModules` in `eslint.config.js`. A type import from the bridge is allowed. The [views](../../design/core/bridge-window/control/views.md#decisions) say why.

  A view in `packages/core/bridge/src/control/views/` refuses a `node:` import too, and takes values only from other views and `bundledModules`, since the page bundles it.

  In the bridge's `src/` and `scripts/`, only `src/game/` and `src/tuner/` itself may import from `src/tuner/`, since the [game client](../../design/core/bridge/game-client.md) is the one way to the game. In its tests, only `test/game/` and `test/tuner/` may, except `framing.ts`, whose frames the fake game speaks.

  A tuner probe script, which runs raw Lua in any state, is the one exception. It fails lint, so it can't be committed by mistake. Delete it after the check.

  ESLint reads only JavaScript and TypeScript, so lint runs a comment script for each comment syntax, named for it rather than for a language. Each entry file lists its file patterns, so a new language with the same syntax only adds a pattern:

  - `scripts/dash-comments/` reads `--` comments, in Lua and SQL. The CI `lint` job has no Lua tool.
  - `scripts/hash-comments/` reads `#` comments, in YAML and CMake files. It runs only the block and doc path rules below.
  - `scripts/slash-comments/` reads `//` and `/* */` comments, in Rust, CSS, C++, and `.S` assembly. It skips [MinHook's source](cpp.md). It reads a `/* */` comment only when nothing follows it on its last line.

  A comment line over 80 columns fails, counting a tab as 4 and a character as 1, the same as ESLint's `max-len`.
- It also runs `scripts/lua-patterns/`, which fails on a class such as `%a` in a pattern in the mods' Lua, outside their tests. It reads a string as a pattern when its line calls `find`, `match`, `gmatch`, or `gsub`, or sets a name with `pattern` in it.
- It also runs `scripts/test-only-exports/`, which fails on a value export in `packages/core/bridge/src/` that no other source file imports. Types don't count, because they only describe a public call.

  The bridge's scripts, the repo's scripts, the bridge window's page in `packages/core/app/ui/src/`, and `test/contract.test.ts` count as importers too. Other tests don't, so an export that only tests import fails.

  Some exports stay with no importer, each with its reason in the script's allow list: `src/agents/prompt.ts`, which the agent loop will call, and `src/model/menu.ts`, whose parts `askMenu` splits from the terminal.

  It reads imports with regexes, so it fails on a form it can't read. In `src/`, write each import on one line, use no dynamic `import()`, and export only declarations, with no `export { … }`, `export * from`, or `export default`.
- These scripts and `scripts/check-docs/` list and read the repo's files through `scripts/repo-files/`. Each entry file holds only its file patterns and its check. Lint runs each script with its own `node` call, so a failure names its script.
- Lint also checks these [comment rules](comments.md), in every comment syntax above, from the shared code in `scripts/comment-rules/`. A broken rule fails the build.
  - A comment block over one line, the file header included. Comments on touching lines make one block, and so do the lines of one block comment. A comment after code on its line doesn't count.
  - A line number, such as "line 12" or "lines 3 to 5".
  - "such as", "for example", or "for instance" followed by a quoted or code example.
  - A data shape: `{` followed by a quote, a quoted key before a colon, or a `{` around two or more bare names, such as the fields of a row.
  - These are heuristics, so a comment can opt out of the line number, example, and JSON shape rules by holding `comment-lint-ignore:` and a short reason. A marker with no reason skips nothing.

    It covers only its own comment line. The block and line width rules have no opt-out.
  - A path to a doc that doesn't exist, or a path with a `*` whose file does exist, as [docs.md](../docs.md#structure) describes. It has no opt-out, because a doc that isn't written yet takes a `*`.
  - Lint can't see a comment that restates the next line of code, or a data shape written as prose, such as the fields that a test fake reads from its data. Those stay with review.
