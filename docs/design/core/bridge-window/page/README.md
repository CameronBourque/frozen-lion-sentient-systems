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
