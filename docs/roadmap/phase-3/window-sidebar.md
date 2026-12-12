# Window sidebar

Add the sidebar beside the feed, with the **Setup** and **Limits** frames, which you hide to give the feed the window's width. Part of [phase 3](README.md).

## Tasks

1. **Sidebar.** Under the header, one frame on the left of the feed holds the other frames. Its close button at the top right hides it. With the sidebar hidden, the pointer at the window's left edge, or the keyboard's focus, shows a sliver with an open button.

   The page keeps whether it is hidden, and which feed tab is open, in `localStorage` between launches. A saved **Agent actions** tab opens **Logs** while the log level turns it off. Commit: `feat(core): add the bridge window sidebar`.
2. **Setup frame.** Show the applied setup, or "Not set up yet", with **Edit** or **Set up**. The run buttons and the frame's button set themselves from their action in the status with one helper, so each one that doesn't act is off with the action's reason, such as "A run plays".

   Each frame takes the status as the header and the feed do, so a frame can show or hide by the connection. Until [Window setup](window-setup.md) adds the form, the button stays off with the reason that the form comes later. Commit: `feat(core): show the setup in the bridge window sidebar`.
3. **Limits frame.** Show each limit with its value and a mark on each override, and **Change limits**, which follows the limits action.

   **Change limits** opens the fields with **Save to config file** and **Use config value**. A 400 shows its message under the field. Commit: `feat(core): set limits from the bridge window sidebar`.

## Done when

In a running game, a turn count of 1 set in the sidebar stops the run after one turn, and the header shows it first. During the run, the Setup frame's button is off with "A run plays".

With the sidebar hidden, the feed takes the window's width and keeps its newest record in view, and the sidebar and the tab stay as they were after a relaunch.

## Record

- [design/core/bridge-window/sidebar.md](../../design/core/bridge-window/sidebar.md): the sidebar, its frames, and the saved choices.
- [design/core/bridge-window/control/limits.md](../../design/core/bridge-window/control/limits.md): the limits frame.
