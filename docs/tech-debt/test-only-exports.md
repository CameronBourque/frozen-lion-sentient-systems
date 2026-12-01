# Test-only exports

Bridge files used to export inner helpers only so tests could call them. Their tests now go through the public calls, and the helpers are private, so a file's insides can change without a change to its tests. A lint check would stop new ones.

## Now

No file in `packages/core/bridge/src/` exports a helper that only its tests import. Some exports that no other source file or script imports are fine as they are:

- the schemas that `test/contract.test.ts` checks the Lua fixtures with, such as `STATE` and `SEARCH`,
- the exports of `src/agents/prompt.ts`, which the agent loop will call,
- types, which only describe a public function's parameters or result.

`src/model/menu.ts` exports `startMenu`, `moveMenu`, `menuLines`, `keyAction`, `screenRows`, and `WINDOW_SIZE`, because `askMenu` needs a terminal. [code.md](../rules/code.md#conventions) asks for that split, so it stays.

Nothing stops a new export that only tests import.

## Proposal

Add a check to `npm run lint`, in `scripts/`, that fails on an export that no other source file or script imports, with an allow list for the kinds of export above that stay. It reads imports with regexes, so it also fails on an import or export form it can't read.

## Tasks

- Add the check, its tests, and its rules in [code.md](../rules/code.md#lint).

## Done when

`npm run lint` fails on a new export that only tests import.
