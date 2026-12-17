# First install

Start the bridge on a first install with no config file, take an API key in the console as the window does, and show why the bridge couldn't start when it can't. Part of [phase 3](README.md).

A missing config file isn't an error once both front ends can set up the agent: the template is a config with empty keys, which the bridge already runs with. So the bridge writes it and keeps running, in the console and the window alike.

## Tasks

1. **Console API key.** The console's **Provider** menu lists every provider that has the run mode, as the window does, with no mark for a missing key.

   Picking a provider with no key asks for the key in a text question that masks what you type and takes a paste. The same holds for the **Sign-in** menu's **API key** row. The key goes through `setApiKey`, so it is held until a setup with that provider is applied and saved, as in the window.

   Esc at the question goes back to the menu. When the model list fails on a key, typed or from the file, the **What now?** menu offers **Enter another key**. Commit: `feat(core): enter an API key in the console`.
2. **No config file.** A missing config file gets the template, and the bridge loads it, warns with its path, and keeps running, in every front end. When the template can't be written, the bridge runs on it from memory and warns that settings won't be saved.

   The warning for a missing key names both ways to give one: the setup, or the config file. Commit: `feat(core): start the bridge with no config file`.
3. **Start error.** When the bridge exits before its `READY` line, the app shows the bridge's last lines in a native message box, such as a config file with errors, and then exits. Commit: `feat(core): show why the bridge couldn't start in the bridge window`.

## Done when

- With `tmp/sentient-systems.yaml` moved away, `npm run dev` writes the template there, warns, and opens on the **Main menu**. Its setup lists every provider, takes a pasted API key for one with none, and the file then holds the key and the model.
- With the file moved away again, `npm run app` opens the window and writes the template. The window sets up an API key model, and the file then holds the key and the model.
- With an unknown field in that file, `npm run app` shows a message box that names the field, and exits once it is closed.

## Record

- [design/core/bridge/settings.md](../../design/core/bridge/settings.md): a missing file loads the template in every front end, the fallback when it can't be written, and the decision row for a missing file.
- [design/core/run-modes/run-mode-menu.md](../../design/core/run-modes/run-mode-menu.md): every provider with the mode is listed, and one with no key asks for it.
- [design/core/picker/menus.md](../../design/core/picker/menus.md): the key question, and **Enter another key** in the **What now?** menu.
- [design/core/picker/sign-in.md](../../design/core/picker/sign-in.md): the **API key** row shows with no key, and asks for it.
- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md): in the app's part, the message box when the bridge exits before its `READY` line.
