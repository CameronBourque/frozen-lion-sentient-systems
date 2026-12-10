# Keep me signed in

Make the ChatGPT sign-in a setup action that both front ends call, and have both ask once before the bridge saves the plan's tokens. Part of [phase 3](README.md).

## Tasks

1. **Setting.** Add `keepPlanSignIn` to the config schema in `src/config.ts`, `true`, `false`, or blank for not asked yet, with a comment in the example file. A new field needs no schema version bump.

   Commit: `feat(core): add the keep plan sign-in setting`.
2. **Tokens in memory.** Give `openAITokens` in `src/model/sign-in/openai-tokens.ts` a `keep` value, which the provider builds it with from `keepPlanSignIn`. Only `true` writes `tokens` to `auth/openai.json`, on a sign-in or a refresh. Blank and `false` keep them in memory.

   A load with `keep` not `true` removes the tokens from the file. A change of `keep` writes or removes them at once. The host ID, the client ID, and the ID token save in every case. Commit: `feat(core): keep plan tokens in memory only`.
3. **Sign-in action.** Give the mode's `signIn.run` a `{ keep }` argument, which it sets on the token store before it signs in. Add `signIn(provider, { keep })` to the control layer, which saves `keep` to `keepPlanSignIn`, then runs the mode's sign-in.

   The status's `signIn` is `none`, or `waiting` while the browser is open. A `sign-in` action acts in `idle`, and not while a setup is checked or a sign-in waits. Commit: `feat(core): sign in to a plan from the control layer`.
4. **Console question.** The picker signs in through the control layer's `signIn`. When the provider isn't signed in and `keepPlanSignIn` is blank, it first asks "Keep me signed in on this computer?". Commit: `feat(core): ask whether to keep a ChatGPT sign-in`.

## Done when

Tests cover each value of `keepPlanSignIn`. After a sign-in with `false`, `auth/openai.json` holds no tokens, and the next start of the bridge asks to sign in again.

A change from `true` to `false` removes the saved tokens. The picker asks only while the setting is blank and the browser is about to open.

## Record

- [design/core/settings.md](../../design/core/settings.md): add `keepPlanSignIn`, and that `auth/openai.json` holds tokens only while it is `true`.
- [design/core/run-modes/subscription-token.md](../../design/core/run-modes/subscription-token.md): the memory-only mode, and `keep` on the sign-in.
- [design/core/bridge-window/control.md](../../design/core/bridge-window/control.md): `signIn`, the status's `signIn`, and the `sign-in` action.
- [design/core/picker/sign-in.md](../../design/core/picker/sign-in.md): the question before the browser opens.
- [design/core/bridge-window/setup.md](../../design/core/bridge-window/setup.md): the checkbox sends `keep` to `signIn`.
