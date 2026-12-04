# Window setup

Show the picker's questions, the API key field, and the sign-in in the window. Part of [phase 3](README.md).

## Tasks

1. **Question steps.** Show each `question` event as one step: its title, its labels as a list with the start row selected, and **Next**, which calls `POST /answer`. **Quit** in a question cancels it, as Ctrl+C does in the console. Commit: `feat(core): answer the picker in the bridge window`.
2. **API key field.** In a provider question, a row whose `ready` result says the key is missing shows a password field. **Save** calls `POST /api-key`, then answers the question with that row. Commit: `feat(core): enter an API key in the bridge window`.
3. **Sign-in.** While a sign-in waits for the browser, show that it waits, with the provider's name. Show the "Keep me signed in on this computer?" question as a checkbox and **Continue**. Commit: `feat(core): show the ChatGPT sign-in in the bridge window`.

## Done when

With no model saved and no API key, the window sets up an API key model, and the config file then holds the key and the model. With a ChatGPT plan, the window signs in and plays a turn.

## Record

Nothing new. [setup.md](../../design/core/bridge-window/setup.md) already describes it.
