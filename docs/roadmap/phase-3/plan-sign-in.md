# Keep me signed in

Ask before the windowed bridge saves a ChatGPT plan's tokens, as [subscription-token.md](../../design/core/subscription-token.md) leaves to the window. Part of [phase 3](README.md).

## Tasks

1. **Setting.** Add `keepPlanSignIn` to the config schema in `src/config.ts`, `true`, `false`, or blank for not asked yet, with a comment in the example file. Follow [versioning.md](../../design/versioning.md#bump-rules) for the schema version.

   Commit: `feat(core): add the keep plan sign-in setting`.
2. **Tokens in memory.** Give `openAITokens` in `src/model/sign-in/openai-tokens.ts` a mode that keeps the tokens in memory and writes no `tokens` to `auth/openai.json`. A terminal run keeps saving them, as today. Commit: `feat(core): keep plan tokens in memory only`.
3. **Ask.** With `--window` and `keepPlanSignIn` blank, ask "Keep me signed in on this computer?" as a `question` event before the browser opens, and save the answer to the config file. Commit: `feat(core): ask whether to keep a ChatGPT sign-in`.

## Done when

Tests cover each value of `keepPlanSignIn`. After a sign-in with `false`, `auth/openai.json` holds no tokens, and the next start of the bridge asks to sign in again.

## Record

- [design/core/settings.md](../../design/core/settings.md): add `keepPlanSignIn`.
- [design/core/subscription-token.md](../../design/core/subscription-token.md): the memory-only mode.
