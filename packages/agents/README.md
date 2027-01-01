# Agent players mod

Turns a human player slot into an LLM agent. It depends on the core mod, and its agents read the game and act only through the core API.

Design: [docs/design/agents/](../../docs/design/agents/README.md).

The personality and sweat level files live in the bridge, in `packages/core/bridge/knowledge/`. See [knowledge-files.md](../../docs/design/knowledge-files.md#file-layout).

## Tests

The Lua tests are in `mod/Test/`. From the repo root, run `npm run test:lua`, which runs the core mod's tests too. See [testing.md](../../docs/rules/testing.md#tests-and-coverage).

## Build the DLL

From the repo root, run `npm run build:dll`, on Windows, macOS, or Linux. It builds the DLL in `dll/` into `mod/Binaries/Win64/`, which git ignores.

On Windows it runs the tests too, and then adds the SQL that makes the game load the DLL. Without that build, the mod plays on the game's own DLL, and only an agent's denouncements [wait longer](../../docs/design/core/mod/actions/denounce.md#when-it-goes-out).

Close the game before you build. What the build needs is in [cpp.md](../../docs/rules/code/cpp.md), and what the DLL is for is in [dll/](../../docs/design/agents/dll/README.md).

## Install for testing

Follow the [core mod's steps](../core/mod/README.md#install-for-testing). `npm run link-mod` links both mods. In **Additional Content**, turn on **Sentient Systems Agents** as well as **Sentient Systems Core**.

After a restart with the mod on, the main menu has a **Sentient Systems** entry after **Multiplayer**. It opens the mod's lobby, where each seat but yours is a human, an agent, or an AI. You choose a leader and a difficulty for each seat.

Beside the seats are the settings of the game's **Host Game** screen, and the map size sets how many seats there are. **Turn Style** sets whether people and agents play at the same time or one at a time.

**Start Game** starts a private hosted game with those seats and settings, where an agent's seat is a human seat. That needs a connection to the 2K account. When Civ VI can't host, a local game starts instead, with the same seats and settings. A line beside the button says which kind to expect.

How the mod adds the lobby is in [agent-option.md](../../docs/design/agents/slot-type/agent-option.md).

In a game from the lobby, **Save Game** in the pause menu saves to `Saves/Sentient Systems/Local/`, and a quicksave is saved there too. Autosaves go to a folder in `auto` there. **Load Game** in the lobby works offline too. It lists that folder, and its **Autosaves** box lists the last game's.

**Load Game** in the pause menu lists the same saves. The game exits to the main menu, and the save loads from there with no click. The button is gray with no connection. A game with several people doesn't have it, so load its saves from the lobby.

Other games keep the game's own folders. See [game-modes.md](../../docs/design/agents/slot-type/game-modes.md#saves).

When a game from the lobby loads, the mod tells core [which seats are agents](../../docs/design/architecture/agent-players.md#player-list), so an agent never plays your seat.

When a game loads with the mod on, `Lua.log` has the line `SentientSystemsAgents_UI loaded, version <version>`. The log's folder is in [local paths](../../docs/findings/README.md#local-paths).
