# Page

What the bridge window's page shows, and where each part comes from. The page is the HTML, CSS, and TypeScript in `packages/core/app/ui/`. Part of the [bridge window](../README.md).

| File | Covers |
| --- | --- |
| [screens.md](screens.md) | Which screen shows, by the connection, and the **Main menu** |
| [header.md](header.md) | The run's header: the status summary's fields, the link line, and the run buttons |
| [feed/](feed/README.md) | The current game's newest records, and the frame with their tabs |
| [sidebar.md](sidebar.md) | The frame left of the feed that holds the other frames, and the choices the page keeps between launches |
| [frames.md](frames.md) | The sidebar's **Connection**, **Setup**, and **Limits** frames |
| [setup-form.md](setup-form.md) | The form that sets up the built-in agent over the feed |

## Run screen

While a run plays, the window shows:

- the header, with the [status summary](../control/status-summary.md)'s parts,
- each agent action and its reason, from the `action` records in the [log](../../bridge/logs.md),
- the newest log lines, with warnings and errors marked.

The page gets each one from the [control layer](../control/README.md)'s events. The actions and the log lines come from the [feed](feed/README.md).

## Bridge line

Over every screen, a line in the warning color, the header's [link line](header.md#link-line) gold, says when the page has lost the bridge, as [reopening](../control/control-api/events.md#reopening) describes. It gives the reason and the time of the next try, such as "Lost the bridge: Failed to fetch. Connecting again at 2:32:05 PM."

`showBridgeLine` in `ui/src/bridge-line.ts` writes it into `#bridge-line`, a status region, so a screen reader reads it, and hides it once the link is open again. It sits outside the screens, so the **Main menu** shows it too.

The screens keep the last status they had while the bridge is lost. A button pressed then fails with "Can't reach the bridge."

## Decisions

| Decision | Reason |
| --- | --- |
| The bridge's line sits over every screen, not in the header's link line | The header shows only on the run's screen, and a lost bridge stops the **Main menu** too |
