# Window sidebar

Add the sidebar beside the feed, with the **Setup** and **Limits** frames, which you hide to give the feed the window's width. Part of [phase 3](README.md).

## Tasks

1. **Sidebar.** One frame on the left holds the other frames. Its close button at the top right hides it. With the sidebar hidden, the pointer at the window's left edge shows a sliver with an open button.

   The page keeps whether it is hidden, and which feed tab is open, in `localStorage` between launches. A saved **Agent actions** tab opens **Logs** while the log level turns it off. Commit: `feat(core): add the bridge window sidebar`.
2. **Setup frame.** Show the applied setup, or "Not set up yet", with **Edit** or **Set up**. While a run plays, the button is off and the frame says "Stop the run to edit". Commit: `feat(core): show the setup in the bridge window sidebar`.
3. **Limits frame.** Show each limit with its value and a mark on each override, and **Change limits**, which opens the fields with **Save to config file** and **Use config value**. A 400 shows its message under the field. Commit: `feat(core): set limits from the bridge window sidebar`.

## Done when

In a running game, a turn count of 1 set in the sidebar stops the run after one turn, and the header shows it first. **Edit** is off during the run and on after it stops.

## Record

- [design/core/bridge-window/status-view.md](../../design/core/bridge-window/status-view.md): the sidebar.
- [design/core/bridge-window/control/limits.md](../../design/core/bridge-window/control/limits.md): the limits frame.
