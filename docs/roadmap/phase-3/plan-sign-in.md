# Keep me signed in

Make the ChatGPT sign-in a setup action that both front ends call, and ask before it saves the plan's tokens, as [subscription-token.md](../../design/core/subscription-token.md) leaves to the window. Part of [phase 3](README.md).

## Tasks

1. **Setting.** Add `keepPlanSignIn` to the config schema in `src/config.ts`, `true`, `false`, or blank for not asked yet, with a comment in the example file. Follow [versioning.md](../../design/versioning.md#bump-rules) for the schema version.

   Commit: `feat(core): add the keep plan sign-in setting`.
2. **Tokens in memory.** Give `openAITokens` in `src/model/sign-in/openai-tokens.ts` a mode that keeps the tokens in memory and writes no `tokens` to `auth/openai.json`. Commit: `feat(core): keep plan tokens in memory only`.
3. **Sign-in action.** Add `signIn(provider, { keep })` to the control layer, which opens the browser and reports that it waits in the status.

   The console's picker asks "Keep me signed in on this computer?" while `keepPlanSignIn` is blank, and saves the answer. Commit: `feat(core): ask whether to keep a ChatGPT sign-in`.

## Done when

Tests cover each value of `keepPlanSignIn`. After a sign-in with `false`, `auth/openai.json` holds no tokens, and the next start of the bridge asks to sign in again.

## Record

- [design/core/settings.md](../../design/core/settings.md): add `keepPlanSignIn`.
- [design/core/subscription-token.md](../../design/core/subscription-token.md): the memory-only mode.
- [design/core/bridge-window/setup.md](../../design/core/bridge-window/setup.md): `signIn`.
