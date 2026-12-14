# Keep checkbox without a sign-in

The setup form's **Keep me signed in on this computer** checkbox takes effect only when the user clicks the sign-in button. Ticking or clearing it alone saves nothing, so a user who is signed in already has to sign in again to change it.

This debt blocks no phase or step.

## Now

- `signInField` in `packages/core/app/ui/src/sign-in-field.ts` sends the checkbox's value only in `POST /sign-in`, with the provider.
- `signInToPlan` in `packages/core/bridge/src/control/sign-in.ts` saves the answer to `keepPlanSignIn` in the config file, then runs the sign-in, which calls `setKeep` on the token store.
- `setKeep` in `packages/core/bridge/src/model/sign-in/openai-tokens.ts` already writes tokens it holds to disk, or takes them off, when the answer changes, with no browser.
- On 2026-12-14, a live check found that a change of the checkbox alone did nothing until **Sign in again** was clicked.

## Proposal

A change of the checkbox saves the answer at once, through a control call that saves `keepPlanSignIn` and calls the plan's `setKeep`, with no sign-in. The sign-in still sends the checkbox's value, so a first sign-in keeps the answer too.

## Questions

- Is the call its own route, such as `POST /keep-sign-in`, or part of a wider settings route?
- Does the call follow the `sign-in` action, so it is off while a run plays, since a run reads the tokens?
- Should clearing the checkbox delete kept tokens from disk at once, and say so under the field?

## Done when

Ticking or clearing the checkbox, with no click on the sign-in button, saves the answer to the config file and moves the plan's tokens on or off the disk, and a test covers both.
