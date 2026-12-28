# Core mod

The in-game half of core: turn events, the state serializer, the action API, checkpoint IDs, and Civilopedia lookup.

Design: [docs/design/core/mod/](../../../docs/design/core/mod/README.md). Game API findings: [docs/findings/game-api.md](../../../docs/findings/game-api.md) and [docs/findings/lua/contexts.md](../../../docs/findings/lua/contexts.md).

## Tests

The Lua tests are in `Test/`. From the repo root, run `npm run test:lua`. They need Lua 5.1.5 and busted. See [testing.md](../../../docs/rules/testing.md).

## Install for testing

A directory junction links this folder into the game's user mods folder, so the game loads your changes without a copy. Creating a junction doesn't need an administrator prompt. The mods folder for the test machine is in [local paths](../../../docs/findings/README.md#local-paths).

1. Close the game.
2. From the repo root, run `npm run link-mod`.
3. Start the game, open **Additional Content**, and turn on **Sentient Systems Core**.
4. Start or load a game with the mod on.

The script finds your Documents folder from the registry value `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders\Personal`, so it works when OneDrive backs up your Documents folder.

If it can't read the value, it warns and uses `%USERPROFILE%\Documents`. It makes the `Mods` folder if the game hasn't yet, but it needs the game to have started once.

The script links each mod in the `mods` list in `scripts/link-mod/src/index.mjs`. When one mod can't be linked, it still links the others and exits 1.

Running it again is safe. If the link already points at this checkout, it says so and exits 0. If the link points at another folder, or a real folder is in its place, it prints the path, exits 1, and leaves that mod as it was.

After a change, load the game again. You don't need to restart the game or turn the mod on again. This held for changes to the Lua files and to the `.modinfo` on 2026-10-22.

After you add a file to the `.modinfo`, restart the game instead, because the game reads each mod's file list only when it starts. Restart it after you change a `LoadOrder` too, because the game [keeps the old order](../../../docs/findings/lua/contexts.md#what-two-mods-share) until then.

While a game runs, saving a change to `UI/SentientSystemsCore_UI.lua` [reloads that script](../../../docs/findings/lua/state-list.md) on its own. This empties the [player list](../../../docs/design/architecture.md#player-list), so load a save before you go on with a game from the lobby.

To try a change to a file in `Scripts/` without a load, send `SentientSystems_Include("<file name>")` to `SentientSystemsCore_UI` from the tuner, which reads the file from disk again. See [lua/contexts.md](../../../docs/findings/lua/contexts.md#the-core-mods-states).

To remove the links, run `npm run link-mod -- --remove`. In PowerShell, write the `--` as `'--'`. It removes only links, never a real folder. To remove one by hand, run `rmdir` on its junction in the `Mods` folder. `rmdir` without `/S` removes only the link and leaves this folder alone.
