# Run mode without a terminal

Without a terminal, the bridge always plays in API key mode, even when the saved model was picked in another run mode, so a plan model can run on a paid API key.

This debt can spend money that no limit stops. Fix it before runs start without a terminal, such as from a script or a scheduled task.

## Now

- `chooseModel` in `packages/core/bridge/src/model/choose.ts` returns `"api-key"` whenever `ask` is undefined, which `main.ts` and `scripts/ask.ts` set when `process.stdin.isTTY` is false. It never reads `config.model.mode`.
- `savedModelWarning` in `src/model/picker.ts` checks only API key mode, and [picker.md](../design/core/picker.md) says the bridge uses API key mode without a terminal.
- A model picked in **Subscription token** mode saves `price` as unset, because `pickFromList` stores no price for a mode that isn't priced.
- So with a plan model saved and an OpenAI key in the config file or in `OPENAI_API_KEY`, a start without a terminal plays on the API key with no price. The cost limits in `limits` never count a dollar, and the log shows no cost.
- The tests in `test/model/choose.test.ts` cover a start without a terminal in API key mode only.

## Proposal

Without a terminal, use the saved `config.model.mode`. If that mode's provider is ready, as `offeredProviders` says, play in it. Otherwise warn with the mode's reason, as `savedModelWarning` does for API key mode, and play no turns. Then update the text and the `## Decisions` table of [picker.md](../design/core/picker.md).

## Questions

- A plan mode can need a browser sign-in. Without a terminal, does the bridge warn and play no turns, or try the saved token first, as `signIn` in `src/model/sign-in/openai.ts` does?
- Does `scripts/ask.ts` follow the same rule?

## Done when

A start without a terminal plays in the saved run mode or warns why it can't, never switches to API key mode on its own, and a test covers a saved plan model with an API key set.
