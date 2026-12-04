# Setup

How the window asks for the run mode, provider, sign-in, model, and effort, and what it adds to the console's picker. Part of the [bridge window](README.md).

## Steps

The window starts on setup and shows the same steps the console picker asks: the run mode, the provider, the sign-in, the model, and the effort.

`pickModel(config, io)` in `src/model/picker.ts` already asks through an `io` function. In the window, that function sends a picker question event and waits for `answer`. The page shows each question as one step of a form, with the saved choice selected.

So the window has the same steps, order, fallbacks, and **What now?** menu as the [picker](../picker.md), with no second copy of the logic.

## What the window adds

The window adds what the console doesn't ask:

- **API key.** When a provider has no key, its step shows a key field. The key goes to `saveApiKey` and nowhere else.
- **ChatGPT sign-in.** The [sign-in](../subscription-token.md) opens the browser as it does today, and the window shows that it waits for it.
- **Keep me signed in.** A checkbox at the sign-in, off by default. When it is off, the bridge keeps the plan tokens in memory only, and you sign in on each start of the bridge. The config file remembers the answer. The console still saves the tokens with no question.

## Decisions

| Decision | Reason |
| --- | --- |
| The window answers the existing picker through its `io` function | The picker's steps and fallbacks already have tests. A second picker in the page would repeat them and drift |
