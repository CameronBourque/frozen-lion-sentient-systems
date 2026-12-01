# Test-only exports

Bridge files used to export inner helpers only so tests could call them. Their tests now go through the public calls, and the helpers are private. A lint check would stop new ones.

## Now

No bridge file exports a helper that only its tests use. Some exports that no other source file or script uses are fine as they are:

- the schemas that `test/contract.test.ts` checks the Lua fixtures with, such as `STATE` and `SEARCH`,
- the exports of `src/agents/prompt.ts`, which the agent loop will call,
- types that only describe a public function's parameters or result.

`src/model/menu.ts` exports `startMenu`, `moveMenu`, `menuLines`, and `keyAction`, because `askMenu` needs a terminal. [code.md](../rules/code.md#conventions) asks for that split, so it stays.

Nothing stops a new export that only tests use.

## Proposal

Add a check to `npm run lint`, in `scripts/`, that fails on an export that no other source file or script uses, with an allow list for the kinds of export above that stay.

## Questions

- Does the check read imports with the TypeScript compiler API, or is a search for each name enough?

## Done when

`npm run lint` fails on a new export that only tests use.
