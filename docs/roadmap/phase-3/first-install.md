# First install

Start the bridge window on a first install with no config file, and show why the bridge couldn't start when it can't. Part of [phase 3](README.md).

## Tasks

1. **No config file.** With `--window`, a missing config file gets the template, as now, and the bridge loads it and keeps running, so the window's setup fills it in. Without `--window`, the bridge still writes the template and exits.

   The template passes `parseConfig`, and its empty keys only warn. Commit: `feat(core): start the bridge window with no config file`.
2. **Start error.** When the bridge exits before its `READY` line, the app shows the bridge's last lines in a native message box, such as a config file with errors, and then exits. Commit: `feat(core): show why the bridge couldn't start in the bridge window`.

## Done when

- With `tmp/sentient-systems.yaml` moved away, `npm run app` opens the window and writes the template there. The window sets up an API key model, and the file then holds the key and the model.
- With an unknown field in that file, `npm run app` shows a message box that names the field, and exits once it is closed.
- `npm run dev` with no config file still writes the template and exits.

## Record

- [design/core/bridge/settings.md](../../design/core/bridge/settings.md): a missing file under `--window`, and the decision row for a missing file.
- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): in the app's part, the message box when the bridge exits before its `READY` line.
