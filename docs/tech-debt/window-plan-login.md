# Plan login in the window

The window's setup form can't pick between a plan's own login and the provider's API key, which the Agent SDK mode needs. The mode is off, so nothing needs the choice yet.

This debt blocks turning on the Agent SDK mode, as its [flag](../design/core/run-modes/anthropic-agent-sdk-runner.md#flag) says.

## Now

- `CLAUDE_AGENT_SDK_ENABLED` in `packages/core/bridge/src/model/providers/anthropic.ts` is `false`, so the Agent SDK mode has no providers, and the form's radio for it is off.
- The bridge already lists the choices: `GET /sign-in-options` gives the Claude plan and the API key, each ready or with its reason, through `signInOptions` in `packages/core/bridge/src/model/setup.ts`.
- `checkSetup` names a `signIn` problem, and `POST /setup` takes `signIn`, but the form sends no `signIn` and shows no sign-in choice.
- The console's picker has the choice, as its [plan login](../design/core/picker/sign-in.md#plan-login) says.

## Proposal

In a mode with a plan login, the form reads `GET /sign-in-options` once the provider is picked and shows a **Sign-in** choice of the plan and **API key**, each with its reason when it isn't ready.

The API key choice shows the [key field](../design/core/bridge-window/page/setup-form.md#api-key) by its rule in `packages/core/bridge/src/control/views/setup.ts`. The form sends the choice in the model list's query and in `POST /setup`.

## Questions

- With one login ready, does the form pick it and hide the choice, as the picker skips its menu?

## Done when

With the Agent SDK mode on, the form sets up a Claude plan and an API key on Anthropic, and the form's tests cover the choice.
