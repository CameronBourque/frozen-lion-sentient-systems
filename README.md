# Frozen Lion's Sentient Systems

Civilization VI mods and a bridge program that let LLM agents play Civ VI as full players. An agent takes your slot in a single-player game and plays it against the native AI.

## Requirements

You need these to play:

- Windows.
- Civilization VI with the Gathering Storm expansion.
- One of these for the agent's model:
  - an API key from Anthropic, OpenAI, Google, or xAI,
  - a ChatGPT plan,
  - an MCP client, such as Claude Code, as [Play from an MCP client](#play-from-an-mcp-client) says.

You pay your provider for the tokens that the agent spends. [The game](docs/findings/agent-runs/mvp-gate/README.md#the-game) in the MVP gate run has the tokens that a full game spent.

## Install

The mod and the bridge must come from the same release.

1. Open the [latest release](https://github.com/CameronBourque/frozen-lion-sentient-systems/releases/latest).
2. Download `sentient-systems-setup-win32-x64.exe` and **Source code (zip)**.
3. Run `sentient-systems-setup-win32-x64.exe`.
4. Unzip the source code.
5. Copy its `packages/core/mod` folder into `Documents\My Games\Sid Meier's Civilization VI\Mods\`. If the `Mods` folder isn't there, make it.
6. Rename the copied folder to `SentientSystemsCore`.
7. Start Civ VI, and open **Options**.
8. Turn on **Tuner (disables achievements)**, and restart the game when it asks. The bridge reaches the game through the tuner.
9. Open **Additional Content**, and turn on **Sentient Systems Core**.

## Play

1. Start or load a single-player game with **Sentient Systems Core** on. The agent plays your civilization.
2. Open **Sentient Systems** from the Start menu.
3. On the **Main menu**, choose **Built-in agent**.
4. In the **Setup** frame, choose **Set up**.
5. Pick the run mode, the provider, and the model.
6. Enter your API key, or sign in to your plan.
7. Choose **Save**.
8. Choose **Start**. The agent plays each turn until you choose **Stop** or a limit stops it.

You can close the window during a run. The bridge keeps playing, and **Open** on the tray icon brings the window back.

## Play from an MCP client

If you can't use the built-in agent, an MCP client can play the turns with the bridge's tools.

1. Start or load a single-player game with **Sentient Systems Core** on.
2. Open **Sentient Systems**, and choose **MCP** on the **Main menu**.
3. In the **MCP connection help** frame, pick the tab and the shape that your client reads.
4. Choose **Copy**, and paste the text into your client's MCP settings.
5. Ask the client to play your turns.

## Uninstall

1. Delete `SentientSystemsCore` from the `Mods` folder.
2. Uninstall **Sentient Systems** from **Apps** in Windows **Settings**.
3. In the game's **Options**, turn off **Tuner (disables achievements)**.
4. Delete `%APPDATA%\dev.sentient-systems.window`, which holds your settings, API keys, and agent memory.

## Development

To work on the project, start at [AGENTS.md](AGENTS.md) and [docs/README.md](docs/README.md). To link the mod from a clone in place of a copy, see [packages/core/mod/README.md](packages/core/mod/README.md#install-for-testing).

## License

The project is under the Apache License 2.0, in [LICENSE](LICENSE).
