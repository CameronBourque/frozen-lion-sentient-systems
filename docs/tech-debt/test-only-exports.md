# Test-only exports

Some bridge files export inner helpers only so tests can call them. Test each file through its public calls instead, and make the helpers private, so a file's insides can change without a change to its tests. Then a lint check stops new ones.

## Now

A check that reads the imports of `packages/core/bridge/src/` and the scripts finds the exports that no other source file or script imports. Some are fine as they are:

- the schemas that `test/contract.test.ts` checks the Lua fixtures with, such as `STATE` and `SEARCH`,
- the exports of `src/agents/prompt.ts`, which the agent loop will call,
- types, which only describe a public function's parameters or result.

`src/model/menu.ts` exports `startMenu`, `moveMenu`, `menuLines`, `keyAction`, `screenRows`, and `WINDOW_SIZE`, because `askMenu` needs a terminal. [code.md](../rules/code.md#conventions) asks for that split, so it stays.

These exports are imported only by tests:

| File | Exports that only tests import |
| --- | --- |
| `src/config.ts` | `NO_MODEL` |
| `src/events.ts` | `KINDS`, `describeEvent` |
| `src/load-config.ts` | `keyWarning` |
| `src/schemas.ts` | `BOOST` |
| `src/evaluation/measures.ts` | `median`, `snapshotTurns`, `measureTurn` |
| `src/evaluation/report.ts` | `buildReport`, `reportMarkdown`, `reportFilePaths` |
| `src/mcp/in-process.ts` | `CLIENT_NAME` |
| `src/mcp/results.ts` | `NOT_CONNECTED` |
| `src/metrics/metrics-file.ts` | `metricsLines` |
| `src/model/providers/anthropic.ts` | `CLAUDE_AGENT_SDK_ENABLED` |
| `src/model/providers/openai.ts` | `SUBSCRIPTION_LISTER`, `subscriptionMode` |
| `src/model/sign-in/browser.ts` | `browserCommand` |
| `src/model/sign-in/openai-tokens.ts` | `TOKEN_URL`, `authFilePath` |
| `src/model/sign-in/openai.ts` | `DISCOVERY_URL`, `authorizeUrl`, `readCallback` |
| `src/preset/setup.ts` | `setupLua`, `findMismatches`, `waitForState` |
| `src/preset/start.ts` | `HOST_LUA` |

## Proposal

For each file in the table, rewrite its tests to go through its public calls, then drop `export` from the helpers. One commit per file.

Then add a check to `npm run lint`, in `scripts/`, that fails on an export that no other source file or script imports, with an allow list for the kinds of export above that stay. It reads imports with regexes, so it also fails on an import or export form it can't read.

## Questions

- Nine test files build configs with `NO_MODEL`. Do they each write the empty model out, or share one in a test helper?

## Done when

No file in the table exports a helper that only its tests use, and `npm run lint` fails on a new one.
