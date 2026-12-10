# One list fetch for each pick

A pick through the picker reads the provider's model list twice, once for the menu and once to apply it. That costs a second network call, and a warning about the list shows twice.

This debt blocks no phase or step. Pick it up with [Window routes](../roadmap/phase-3/window-routes.md), whose setup menus read the same list, or when the second call is slow.

## Now

- `pickModel` in `packages/core/bridge/src/model/picker.ts` calls `modelOptions` in `packages/core/bridge/src/model/setup.ts` to fill the model menu. It returns a choice with no price.
- `applySetup` in `packages/core/bridge/src/control/runs.ts` calls `buildSetup`, which calls `resolveChoice`, which calls `modelOptions` again to check the choice and take its price, as the [applied setup](../design/core/bridge-window/control/setup.md#applied-setup) says.
- Each call fetches the provider's list, and reads OpenRouter's facts from the cache when the cache is fresh.
- When OpenRouter's list can't be read and there is no cache, each call warns `<error>, so the menu lists every model <provider> has, with no prices`. The second warning logs after the menu has closed.

## Proposal

Let `applySetup` take the list the picker already read. The picker returns the listed models with its choice, and `resolveChoice` checks the choice against them in place of a fetch. A choice with no list, such as the saved model applied with no terminal, still fetches.

## Questions

- Does the list travel with the choice, or does the control layer keep the last list for each provider and run mode for a short time, so the window's routes share it too?
- How old can a list be before the apply fetches again? A person can leave a menu open for minutes.
- Does the warning for a failed OpenRouter list need wording that fits both the menu and the apply?

## Done when

A pick through the menus fetches the provider's list once, a test counts the fetches, and the warning about a failed OpenRouter list shows once.
