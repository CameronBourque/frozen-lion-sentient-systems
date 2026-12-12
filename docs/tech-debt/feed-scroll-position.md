# Feed lists that show at the top

A feed list on a tab that isn't shown opens at its oldest record when its tab is chosen, so the newest records sit below the fold. It happens when the window opens again from the tray and when you switch tabs.

This debt blocks no phase or step. Pick it up with [Window feed pages](../roadmap/phase-3/window-feed-pages.md), which changes how the lists scroll.

## Now

- `feedList` in `packages/core/app/ui/src/feed.ts` scrolls a list to its bottom after `replace`, and after `add` while the list was at its bottom.
- A list on a tab that isn't shown is `hidden`, so it has no height. Its `scrollHeight` is 0, so the scroll does nothing, and its `scrollTop` stays 0.
- On 2026-12-12, in a running game, the window opened again from the tray showed **Logs** at its first record once the tab was chosen. **Agent actions**, the tab shown at open, was at its bottom.

## Proposal

Each list keeps whether it follows the newest record, set from its scroll position on each `scroll` event while it shows, and true at the start and after `replace`.

A list that shows again scrolls to its bottom when it follows, and keeps its place when it doesn't. `following()` reads the flag in place of the measured position, which is 0 for a hidden list.

## Questions

- Should a list scrolled up on a tab you leave keep its place when you come back, or follow again? The proposal keeps its place.

## Done when

After the window opens again from the tray, and after a switch of tabs, each list that followed shows its newest record, and a test covers a hidden list that gets records.
