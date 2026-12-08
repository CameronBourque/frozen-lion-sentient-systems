# Picker over the control API

Let the window answer the existing picker, and save an API key, over the control API. Part of [phase 3](README.md).

## Tasks

1. **Question events.** Add `questionIo` in `src/control/window/questions.ts`, a `PickerIo["ask"]` that sends a `question` event with an ID, title, labels, and start row, and settles on `answer(id, choice)`. `quit()` settles it as cancelled. With `--window`, `chooseModel` gets `questionIo`.

   Commit: `feat(core): ask the picker's questions as control events`.
2. **Answers.** Add `POST /answer`. An answer to an unknown or settled question returns status 409. Commit: `feat(core): answer picker questions over the control API`.
3. **Provider readiness.** A provider question's event also carries each row's `ready` result from its `ModeSupport`, so the window knows which provider needs a key. The console menu doesn't change. Commit: `feat(core): say which providers need a key in the provider question`.
4. **API key.** Add `saveApiKey(provider, key)` in `src/load-config.ts`, which writes `providers.<provider>.apiKey` and keeps the file's comments, as `saveModel` does, and `POST /api-key`. The key never goes into a log record. Commit: `feat(core): save an API key from the control API`.

## Done when

A test runs the whole picker over HTTP, from the run mode to the effort, with a provider that has no key, and the config file then holds the key and the model with its comments kept.

## Record

- [design/core/bridge-window/setup.md](../../design/core/bridge-window/setup.md): name `src/control/window/questions.ts`, and add the readiness field.
