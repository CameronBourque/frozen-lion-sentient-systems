# Changelog

## [0.109.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.108.0...core-v0.109.0) (2027-01-01)


### Features

* **agents:** give agents human seats in a local game ([35d2304](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/35d2304e7c2a5cbd8996bd43945d2bf9985f0dd2))
* **agents:** play a local game without a DLL ([35d2304](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/35d2304e7c2a5cbd8996bd43945d2bf9985f0dd2))
* **agents:** start a local game when hosting fails ([35d2304](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/35d2304e7c2a5cbd8996bd43945d2bf9985f0dd2))


### Bug Fixes

* **agents:** start games from the lobby after an exit ([35d2304](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/35d2304e7c2a5cbd8996bd43945d2bf9985f0dd2))
* **core:** hold an agent's end turn after one that never went out ([35d2304](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/35d2304e7c2a5cbd8996bd43945d2bf9985f0dd2))

## [0.108.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.107.0...core-v0.108.0) (2026-12-31)


### Features

* **agents:** check the game's code before hooking it ([896f503](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/896f5032c45fab8ead0e3739f204db23ea559ce8))
* send an agent's denouncements at once ([896f503](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/896f5032c45fab8ead0e3739f204db23ea559ce8))

## [0.107.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.106.0...core-v0.107.0) (2026-12-31)


### Features

* **core:** delete the logs of unsaved play when a new game starts ([2b6b84c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2b6b84c4313444da913de7e51996627b2251c027))
* **core:** find the logs of unsaved play ([2b6b84c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2b6b84c4313444da913de7e51996627b2251c027))
* **core:** tell a new game from a loaded one ([2b6b84c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2b6b84c4313444da913de7e51996627b2251c027))

## [0.106.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.105.0...core-v0.106.0) (2026-12-31)


### Features

* **core:** add the checkpoint ID to the metrics line ([2e41ab1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2e41ab1e8071e10d9d99c23edf036b6c487f97f9))
* **core:** evaluate a game up to any checkpoint ([2e41ab1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2e41ab1e8071e10d9d99c23edf036b6c487f97f9))
* **core:** evaluate only the branch that finished ([2e41ab1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2e41ab1e8071e10d9d99c23edf036b6c487f97f9))
* **core:** evaluate the game up to its last win ([2e41ab1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2e41ab1e8071e10d9d99c23edf036b6c487f97f9))
* **core:** give each win its own checkpoint ([2e41ab1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2e41ab1e8071e10d9d99c23edf036b6c487f97f9))


### Bug Fixes

* **core:** write the metrics of a loaded turn again ([2e41ab1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2e41ab1e8071e10d9d99c23edf036b6c487f97f9))

## [0.105.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.104.0...core-v0.105.0) (2026-12-31)


### Features

* **core:** find the folder for memory snapshots ([73978a0](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/73978a0853846d336340a816482a24a33e0f6cc9))
* **core:** restore agent memory from the save's checkpoint ([73978a0](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/73978a0853846d336340a816482a24a33e0f6cc9))
* **core:** snapshot agent memory at each save ([73978a0](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/73978a0853846d336340a816482a24a33e0f6cc9))

## [0.104.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.103.2...core-v0.104.0) (2026-12-31)


### Features

* **core:** give each save its own checkpoint ID ([1f2afee](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f2afee78294c8435ca9e84df68d828fac97c4a8))
* **core:** keep a checkpoint ID in the game ([1f2afee](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f2afee78294c8435ca9e84df68d828fac97c4a8))
* **core:** log each save's checkpoint ID ([1f2afee](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f2afee78294c8435ca9e84df68d828fac97c4a8))

## [0.103.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.103.1...core-v0.103.2) (2026-12-31)


### Bug Fixes

* **core:** hide unmet players in other players' relationships ([d8ffa9b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8ffa9b41b0669a5a2c123fe3963da00524a5975))
* **core:** hide unmet players' cities in the religion section ([d8ffa9b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8ffa9b41b0669a5a2c123fe3963da00524a5975))
* **core:** hide unmet players' IDs in emergencies ([d8ffa9b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8ffa9b41b0669a5a2c123fe3963da00524a5975))
* **core:** hide unmet players' IDs in the World Congress ([d8ffa9b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8ffa9b41b0669a5a2c123fe3963da00524a5975))
* **deps:** bump @ai-sdk/google from 4.0.133 to 4.0.149 ([#452](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/452)) ([cb4e9a5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/cb4e9a51ef895c69bac28d7e5da795d59634b8b2))
* **deps:** bump @anthropic-ai/claude-agent-sdk from 0.3.332 to 0.3.358 ([#449](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/449)) ([469ae54](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/469ae543578850be6656c10abef0e3c1fba71449))

## [0.103.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.103.0...core-v0.103.1) (2026-12-30)


### Bug Fixes

* **core:** end a defeated agent's turn ([63812ef](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/63812ef0e9c14f1f61497f3b70136ecc78245125))
* **core:** end the run only when every agent player is defeated ([63812ef](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/63812ef0e9c14f1f61497f3b70136ecc78245125))
* **core:** print a line when no agent player is left ([63812ef](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/63812ef0e9c14f1f61497f3b70136ecc78245125))

## [0.103.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.102.0...core-v0.103.0) (2026-12-30)


### Features

* **core:** let agents choose the kind of war ([bcb2ed4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bcb2ed4aaaf386ab7a62c09c5f7a1c3fb8abd681))
* **core:** let agents denounce a player ([bcb2ed4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bcb2ed4aaaf386ab7a62c09c5f7a1c3fb8abd681))
* **core:** report a held request that failed ([bcb2ed4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bcb2ed4aaaf386ab7a62c09c5f7a1c3fb8abd681))
* **core:** show the wars an agent can declare ([bcb2ed4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bcb2ed4aaaf386ab7a62c09c5f7a1c3fb8abd681))

## [0.102.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.101.1...core-v0.102.0) (2026-12-30)


### Features

* **agents:** keep an agent's leader screens off your screen ([85ada29](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/85ada293238e71d70fc072173c62d166abcacceb))
* **agents:** open an agent's waiting requests at its switch ([85ada29](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/85ada293238e71d70fc072173c62d166abcacceb))
* **core:** answer waiting requests before the turn ends ([85ada29](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/85ada293238e71d70fc072173c62d166abcacceb))
* **core:** let an MCP client answer at an agent's switch ([85ada29](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/85ada293238e71d70fc072173c62d166abcacceb))
* **core:** share the seat claim with the agent players mod ([85ada29](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/85ada293238e71d70fc072173c62d166abcacceb))


### Bug Fixes

* **core:** let an agent play while your deal screen is open ([85ada29](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/85ada293238e71d70fc072173c62d166abcacceb))
* **core:** signal a session at an agent's switch ([85ada29](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/85ada293238e71d70fc072173c62d166abcacceb))

## [0.101.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.101.0...core-v0.101.1) (2026-12-30)


### Bug Fixes

* **core:** give agents beside you their own visible tiles ([b98e79a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b98e79a4b48853f73ac74bd5ff3d63ff5f67d8d6))
* **core:** list each agent's own continents ([b98e79a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b98e79a4b48853f73ac74bd5ff3d63ff5f67d8d6))
* **core:** show agents the stealthy units they find ([b98e79a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b98e79a4b48853f73ac74bd5ff3d63ff5f67d8d6))

## [0.101.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.100.0...core-v0.101.0) (2026-12-30)


### Features

* **agents:** name each agent after its leader ([237c5c3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/237c5c3eed6848a620a19ebd58ca278c531a35e4))
* **agents:** name the people in the lobby ([237c5c3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/237c5c3eed6848a620a19ebd58ca278c531a35e4))
* **agents:** show a name box for every player ([237c5c3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/237c5c3eed6848a620a19ebd58ca278c531a35e4))
* **core:** log each agent's name ([237c5c3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/237c5c3eed6848a620a19ebd58ca278c531a35e4))
* **core:** name the agent in the feed ([237c5c3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/237c5c3eed6848a620a19ebd58ca278c531a35e4))


### Bug Fixes

* **core:** keep each agent's model wait ([237c5c3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/237c5c3eed6848a620a19ebd58ca278c531a35e4))

## [0.100.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.99.1...core-v0.100.0) (2026-12-30)


### Features

* **core:** compare the agents at the top of the report ([1b067a3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1b067a3d9afd9c5b0fa707d87ae3c56a1e787423))
* **core:** measure every agent in a game ([1b067a3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1b067a3d9afd9c5b0fa707d87ae3c56a1e787423))

## [0.99.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.99.0...core-v0.99.1) (2026-12-30)


### Bug Fixes

* **core:** count only the measured agent's model calls ([a14e41b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a14e41b4e610b59d44d594f307502bdf58d5001a))
* **core:** name the player on every agent record ([a14e41b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a14e41b4e610b59d44d594f307502bdf58d5001a))
* **core:** play a turn that began again before a reconnect ([a14e41b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a14e41b4e610b59d44d594f307502bdf58d5001a))
* **core:** write the metrics once per game turn ([a14e41b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a14e41b4e610b59d44d594f307502bdf58d5001a))

## [0.99.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.98.0...core-v0.99.0) (2026-12-29)


### Features

* keep your turn ended while agents act ([9bfb058](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9bfb058025a4619285a38245e48162c2e1f9bc56))


### Bug Fixes

* **agents:** keep your turn open when a move stops short ([9bfb058](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9bfb058025a4619285a38245e48162c2e1f9bc56))
* **core:** never play your seat for an MCP client ([9bfb058](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9bfb058025a4619285a38245e48162c2e1f9bc56))

## [0.98.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.97.0...core-v0.98.0) (2026-12-29)


### Features

* **agents:** end the agents' turns after yours ([790376a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/790376a014e7be3316d5940697dbb29049047ce4))
* **agents:** keep each agent's held requests ([a89f247](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a89f247f7f529ceac5aafce6eeb0e3160a4bc93c))
* **agents:** switch the local seat ([790376a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/790376a014e7be3316d5940697dbb29049047ce4))
* **core:** hold a rock band's concert ([a89f247](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a89f247f7f529ceac5aafce6eeb0e3160a4bc93c))
* **core:** hold requests that need the local seat ([a89f247](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a89f247f7f529ceac5aafce6eeb0e3160a4bc93c))
* **core:** skip the turn signal of an agent that is done ([790376a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/790376a014e7be3316d5940697dbb29049047ce4))
* **core:** start an agent's war on the turn it declares it ([a89f247](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a89f247f7f529ceac5aafce6eeb0e3160a4bc93c))
* **core:** tell the agent that a request is held ([a89f247](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a89f247f7f529ceac5aafce6eeb0e3160a4bc93c))


### Bug Fixes

* **agents:** end a turn that begins again ([790376a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/790376a014e7be3316d5940697dbb29049047ce4))
* **agents:** let everyone vote when the World Congress meets ([790376a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/790376a014e7be3316d5940697dbb29049047ce4))
* **core:** keep each player's end turn and vote apart ([a89f247](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a89f247f7f529ceac5aafce6eeb0e3160a4bc93c))
* **core:** let an agent act right after its own peace offer ([a89f247](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a89f247f7f529ceac5aafce6eeb0e3160a4bc93c))

## [0.97.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.96.0...core-v0.97.0) (2026-12-29)


### Features

* **agents:** keep quicksaves in the mod's folder ([385df8f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/385df8f92aeb81052ce104f8706655f745bc9d7e))
* **agents:** load a game from the lobby ([385df8f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/385df8f92aeb81052ce104f8706655f745bc9d7e))
* **agents:** save the mod's games in their own folder ([385df8f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/385df8f92aeb81052ce104f8706655f745bc9d7e))

## [0.96.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.95.0...core-v0.96.0) (2026-12-28)


### Features

* **core:** let the bridge name the single-player agent ([d8905d7](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8905d7badfdd5d196604481e22326375f44cfc1))
* **core:** name the single-player agent for an MCP client ([d8905d7](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8905d7badfdd5d196604481e22326375f44cfc1))
* **core:** name the single-player agent when a run starts ([d8905d7](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8905d7badfdd5d196604481e22326375f44cfc1))


### Bug Fixes

* **core:** leave your popups open when no agent plays ([d8905d7](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8905d7badfdd5d196604481e22326375f44cfc1))
* **core:** remember leader screens that open before an agent plays ([d8905d7](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d8905d7badfdd5d196604481e22326375f44cfc1))

## [0.95.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.94.0...core-v0.95.0) (2026-12-28)


### Features

* **agents:** list the agents that the lobby marks ([8ebaf87](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/8ebaf879e18ab39ff7a1b9d639cbb6c286679de8))
* **core:** pick agent players from a list ([8ebaf87](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/8ebaf879e18ab39ff7a1b9d639cbb6c286679de8))

## [0.94.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.93.1...core-v0.94.0) (2026-12-27)


### Features

* **agents:** add a main menu entry ([20b6255](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/20b6255af036aa47c5ccba00f38b298c039a3a45))
* **agents:** add the lobby ([20b6255](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/20b6255af036aa47c5ccba00f38b298c039a3a45))
* **agents:** animate the main menu entry ([20b6255](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/20b6255af036aa47c5ccba00f38b298c039a3a45))

## [0.93.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.93.0...core-v0.93.1) (2026-12-27)


### Bug Fixes

* **deps:** bump @modelcontextprotocol/client from 2.5.0 to 2.6.0 ([#391](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/391)) ([882d2a5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/882d2a5e4eaa2117b057930391459b9360946673))
* **deps:** bump @modelcontextprotocol/node from 2.1.2 to 2.1.3 ([#392](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/392)) ([c59d752](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/c59d7523100c0fdf544c0b8de145ea72588bc86d))

## [0.93.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.92.0...core-v0.93.0) (2026-12-19)


### Features

* **core:** add a console shortcut to the installer ([5331e78](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5331e78e4f3f4d78be629f155c3665465f4f76d3))
* **core:** keep the installed app's files in its data folder ([5331e78](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5331e78e4f3f4d78be629f155c3665465f4f76d3))

## [0.92.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.91.0...core-v0.92.0) (2026-12-19)


### Features

* **core:** reopen the window's event stream when it ends ([1fb6527](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1fb6527f67fa3ba10ebe10aeef24d737d0f9155c))


### Bug Fixes

* **core:** close a control API request that fails after its headers ([1fb6527](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1fb6527f67fa3ba10ebe10aeef24d737d0f9155c))

## [0.91.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.90.1...core-v0.91.0) (2026-12-18)


### Features

* **core:** choose the plan login or the API key in the setup form ([34ccd0a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/34ccd0ad83f6c4bb154453391e92dcb24f2ede56))
* **core:** page back through older records in the full-screen console ([34ccd0a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/34ccd0ad83f6c4bb154453391e92dcb24f2ede56))
* **core:** show the feed's lists in the full-screen console ([34ccd0a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/34ccd0ad83f6c4bb154453391e92dcb24f2ede56))


### Bug Fixes

* **core:** number each feed list's lines on its own in the console ([34ccd0a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/34ccd0ad83f6c4bb154453391e92dcb24f2ede56))

## [0.90.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.90.0...core-v0.90.1) (2026-12-17)


### Bug Fixes

* **core:** send a tuner request before it waits for a reply ([7fcfdd0](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7fcfdd0092496905b719ffb7106e5c077d60d8bd))

## [0.90.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.89.2...core-v0.90.0) (2026-12-17)


### Features

* **core:** save the keep checkbox when it changes ([c57df6f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/c57df6fe6482375ada7f9bbcde11b03e9e3eb4ab))

## [0.89.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.89.1...core-v0.89.2) (2026-12-17)


### Bug Fixes

* **deps:** bump ai from 7.1.1 to 7.1.5 ([#334](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/334)) ([1ac1291](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1ac12918b22a2f168c4e4039ac4eeba3883fe7d3))

## [0.89.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.89.0...core-v0.89.1) (2026-12-17)


### Bug Fixes

* **deps:** bump @ai-sdk/anthropic from 4.0.112 to 4.0.120 ([#337](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/337)) ([e40b428](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e40b428b8cce9f51847d3d345f87938380b1b439))
* **deps:** bump @ai-sdk/xai from 5.0.53 to 5.0.62 ([#336](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/336)) ([f77de05](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/f77de059df7f22616fffcf6ae861be7aa024dffb))
* **deps:** bump @modelcontextprotocol/server from 2.4.0 to 2.5.0 ([#335](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/335)) ([7948dd3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7948dd36d805ba10ddd0ec55fe1235b275c04a71))

## [0.89.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.88.0...core-v0.89.0) (2026-12-17)


### Features

* **core:** quit from the bridge window's main menu ([06d4280](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/06d42802a2f77a15db26ac955c2deb447686c6c9))


### Bug Fixes

* **core:** quit the bridge window app on Ctrl+C ([06d4280](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/06d42802a2f77a15db26ac955c2deb447686c6c9))
* **core:** run one copy of the bridge window app ([06d4280](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/06d42802a2f77a15db26ac955c2deb447686c6c9))

## [0.88.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.87.0...core-v0.88.0) (2026-12-17)


### Features

* **core:** enter an API key in the console ([7555d02](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7555d02d04c3667aae6b91118e30c03d87a9d4d5))
* **core:** show why the bridge couldn't start in the bridge window ([7555d02](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7555d02d04c3667aae6b91118e30c03d87a9d4d5))
* **core:** start the bridge with no config file ([7555d02](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7555d02d04c3667aae6b91118e30c03d87a9d4d5))

## [0.87.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.86.3...core-v0.87.0) (2026-12-17)


### ⚠ BREAKING CHANGES

* **core:** drop --mcp

### Features

* **core:** add the console main menu ([5bf7c45](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5bf7c454ab169481e040c54700b08765addb5781))
* **core:** drop --mcp ([5bf7c45](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5bf7c454ab169481e040c54700b08765addb5781))
* **core:** return to the console main menu with Esc ([5bf7c45](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5bf7c454ab169481e040c54700b08765addb5781))
* **core:** show the MCP screens in the console ([5bf7c45](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5bf7c454ab169481e040c54700b08765addb5781))

## [0.86.3](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.86.2...core-v0.86.3) (2026-12-16)


### Bug Fixes

* **deps:** bump @modelcontextprotocol/client from 2.4.0 to 2.5.0 ([#324](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/324)) ([810dd10](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/810dd101b9219398767ff905f88e27e35c045894))

## [0.86.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.86.1...core-v0.86.2) (2026-12-16)


### Bug Fixes

* **deps:** bump @ai-sdk/xai from 5.0.53 to 5.0.62 ([#325](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/325)) ([c998e4a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/c998e4a38603546b1330f717301b90ae1ef5ed8a))

## [0.86.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.86.0...core-v0.86.1) (2026-12-16)


### Bug Fixes

* **deps:** bump @ai-sdk/google from 4.0.133 to 4.0.139 ([#323](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/323)) ([acd7d4f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/acd7d4f10b1f23d893486515a4425e71d6c5a939))

## [0.86.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.85.0...core-v0.86.0) (2026-12-16)


### Features

* **core:** show the limits screen in the console's pane ([4c2ffc7](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/4c2ffc782f194c70c97c328351c86a47b51dfc48))
* **core:** show the setup menus in the console's pane ([4c2ffc7](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/4c2ffc782f194c70c97c328351c86a47b51dfc48))

## [0.85.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.84.0...core-v0.85.0) (2026-12-16)


### Features

* **core:** print the status with Enter only in the line console ([3941bf4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/3941bf43621d81a975682dbdb57e0690026bef9e))
* **core:** show the run status in the full-screen console's header ([3941bf4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/3941bf43621d81a975682dbdb57e0690026bef9e))

## [0.84.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.83.0...core-v0.84.0) (2026-12-16)


### Features

* **core:** count the lines above and below the console's pane ([71e2396](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/71e239628b2b4672ac3100d4da6433024f0e18e0))
* **core:** label the console pane's keys while they act ([71e2396](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/71e239628b2b4672ac3100d4da6433024f0e18e0))
* **core:** scroll the full-screen console's log lines ([71e2396](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/71e239628b2b4672ac3100d4da6433024f0e18e0))

## [0.83.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.82.0...core-v0.83.0) (2026-12-16)


### Features

* **core:** add --plain, and use the line console in a small terminal ([bdcca86](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bdcca86564bdf50b473f242e0fca6023e1f3ec43))
* **core:** draw the console on the full screen ([bdcca86](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bdcca86564bdf50b473f242e0fca6023e1f3ec43))
* **core:** lay out the full-screen console ([bdcca86](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bdcca86564bdf50b473f242e0fca6023e1f3ec43))
* **core:** redraw the full-screen console on resize ([bdcca86](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bdcca86564bdf50b473f242e0fca6023e1f3ec43))


### Bug Fixes

* **core:** keep a closed question in the console's pane until the next one ([bdcca86](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bdcca86564bdf50b473f242e0fca6023e1f3ec43))

## [0.82.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.81.0...core-v0.82.0) (2026-12-15)


### Features

* **core:** measure console text by character width ([2e929e0](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2e929e0ff61885f5c933d4268a0e4836aa6033c4))

## [0.81.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.80.0...core-v0.81.0) (2026-12-15)


### Features

* **core:** leave MCP from the connection frame only ([826dd3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/826dd3ca85d89c2a08f96c9f9f761c243734481b))
* **core:** remember the last connection ([826dd3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/826dd3ca85d89c2a08f96c9f9f761c243734481b))
* **core:** return to the main menu from the bridge window ([826dd3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/826dd3ca85d89c2a08f96c9f9f761c243734481b))
* **core:** save the chosen connection ([826dd3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/826dd3ca85d89c2a08f96c9f9f761c243734481b))

## [0.80.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.79.0...core-v0.80.0) (2026-12-14)


### Features

* **core:** name a failed model call in the status ([67699f8](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/67699f83b1e229180330be520d604b2ef138c6ff))
* **core:** show the game and model links in the bridge window's header ([67699f8](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/67699f83b1e229180330be520d604b2ef138c6ff))

## [0.79.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.78.0...core-v0.79.0) (2026-12-14)


### Features

* **core:** keep the agent's notes in their own feed list ([e53b364](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e53b3640af9ff8bbe765dc9d5a05d2903ce8a76a))
* **core:** log why an agent's note wasn't saved ([e53b364](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e53b3640af9ff8bbe765dc9d5a05d2903ce8a76a))
* **core:** show the agent's notes in the bridge window ([e53b364](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e53b3640af9ff8bbe765dc9d5a05d2903ce8a76a))


### Bug Fixes

* **core:** label the bridge window's feed items in words ([e53b364](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e53b3640af9ff8bbe765dc9d5a05d2903ce8a76a))

## [0.78.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.77.0...core-v0.78.0) (2026-12-14)


### Features

* **core:** give the feed's log records a cursor ([65d6881](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/65d688141b072e8e78a4f7798d8fe10a6b38ab32))
* **core:** read older log records over the control API ([65d6881](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/65d688141b072e8e78a4f7798d8fe10a6b38ab32))
* **core:** scroll back through the feed in the bridge window ([65d6881](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/65d688141b072e8e78a4f7798d8fe10a6b38ab32))


### Bug Fixes

* **core:** stop a loaded feed page from jumping to the bottom ([65d6881](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/65d688141b072e8e78a4f7798d8fe10a6b38ab32))

## [0.77.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.76.0...core-v0.77.0) (2026-12-14)


### Features

* **core:** apply the saved setup when the window launches ([1af6179](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1af6179732fa79ced2e5c17d4343b6c31f67f3b0))
* **core:** enter an API key in the setup form ([1af6179](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1af6179732fa79ced2e5c17d4343b6c31f67f3b0))
* **core:** set up the agent in the bridge window ([1af6179](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1af6179732fa79ced2e5c17d4343b6c31f67f3b0))
* **core:** sign in from the bridge window's setup form ([1af6179](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1af6179732fa79ced2e5c17d4343b6c31f67f3b0))


### Bug Fixes

* **core:** show one eye button inside the API key box ([1af6179](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1af6179732fa79ced2e5c17d4343b6c31f67f3b0))
* **core:** show the API key's error under the key field ([1af6179](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1af6179732fa79ced2e5c17d4343b6c31f67f3b0))

## [0.76.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.75.0...core-v0.76.0) (2026-12-14)


### Features

* **core:** add the bridge window main menu ([da4f660](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/da4f660140640f37e92e1736264e08e9f5deb48b))
* **core:** show the MCP configuration in the bridge window ([da4f660](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/da4f660140640f37e92e1736264e08e9f5deb48b))
* **core:** switch the connection from the bridge window sidebar ([da4f660](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/da4f660140640f37e92e1736264e08e9f5deb48b))

## [0.75.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.74.0...core-v0.75.0) (2026-12-12)


### Features

* **core:** add the bridge window sidebar ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))
* **core:** set limits from the bridge window sidebar ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))
* **core:** show the limits in the bridge window sidebar ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))
* **core:** show the setup in the bridge window sidebar ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))


### Bug Fixes

* **core:** edge the bridge window's sidebar in gold like its sliver ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))
* **core:** keep the bridge window's feed lists at their place ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))
* **core:** point the bridge window's sidebar buttons with arrows ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))
* **core:** say what each limit takes when the front ends refuse a value ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))
* **core:** widen the bridge window's sliver to catch the pointer ([b2d41d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b2d41d544a7bc624f5d0436dffbfbd1aac967136))

## [0.74.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.73.0...core-v0.74.0) (2026-12-12)


### Features

* **core:** apply the saved setup in debug builds of the bridge window ([1f99f3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f99f3c50748e5994c87ea14552cf0d42e6e2f03))
* **core:** send the game's recent log records to the bridge window ([1f99f3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f99f3c50748e5994c87ea14552cf0d42e6e2f03))
* **core:** show agent actions in the bridge window ([1f99f3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f99f3c50748e5994c87ea14552cf0d42e6e2f03))
* **core:** show log lines in the bridge window ([1f99f3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f99f3c50748e5994c87ea14552cf0d42e6e2f03))
* **core:** show the run status in the bridge window ([1f99f3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f99f3c50748e5994c87ea14552cf0d42e6e2f03))
* **core:** start and stop runs from the bridge window ([1f99f3c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1f99f3c50748e5994c87ea14552cf0d42e6e2f03))

## [0.73.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.72.0...core-v0.73.0) (2026-12-11)


### Features

* **core:** bundle the bridge window page ([4ca6fd2](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/4ca6fd28db54b24c24c9dcf1b54e5f88a2b2aa3e))
* **core:** connect the bridge window to the bridge ([4ca6fd2](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/4ca6fd28db54b24c24c9dcf1b54e5f88a2b2aa3e))
* **core:** read control events in the bridge window ([4ca6fd2](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/4ca6fd28db54b24c24c9dcf1b54e5f88a2b2aa3e))

## [0.72.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.71.0...core-v0.72.0) (2026-12-11)


### Features

* **core:** add the bridge window app ([9c44aa5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9c44aa5dabd85579e55339c9597625745c9270f5))
* **core:** keep the bridge window app in the tray ([9c44aa5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9c44aa5dabd85579e55339c9597625745c9270f5))


### Bug Fixes

* **core:** define import.meta.url in the bridge executable ([9c44aa5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9c44aa5dabd85579e55339c9597625745c9270f5))
* scan only the mod for untested Lua files ([9c44aa5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9c44aa5dabd85579e55339c9597625745c9270f5))

## [0.71.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.70.0...core-v0.71.0) (2026-12-10)


### Features

* **core:** set up the agent over the control API ([#288](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/288)) ([18cd2f8](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/18cd2f8256e8edbf4d13cf10123a45baf51f54e1))

## [0.70.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.69.0...core-v0.70.0) (2026-12-10)


### ⚠ BREAKING CHANGES

* **core:** drop --turns and runs with no terminal ([#286](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/286))

### Features

* **core:** drop --turns and runs with no terminal ([#286](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/286)) ([2164bd9](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2164bd9731f80e6ab959124ca3e3b225c5d4a547))

## [0.69.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.68.0...core-v0.69.0) (2026-12-10)


### Features

* **core:** give the MCP configuration in more formats ([#284](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/284)) ([840ee75](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/840ee75e2b37bc76a1f7ef869e08c4517b11b150))

## [0.68.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.67.3...core-v0.68.0) (2026-12-10)


### Features

* **core:** choose the built-in agent or MCP while the bridge runs ([#282](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/282)) ([6b30456](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/6b304566f9c0bcce6591aa11603c272bfde2532d))

## [0.67.3](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.67.2...core-v0.67.3) (2026-12-10)


### Bug Fixes

* **deps:** bump @ai-sdk/google from 4.0.124 to 4.0.133 ([#276](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/276)) ([e8b0bae](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e8b0baeb2e0b82b1b9b4762c61180f6f0c26300e))

## [0.67.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.67.1...core-v0.67.2) (2026-12-10)


### Bug Fixes

* **deps:** bump @anthropic-ai/claude-agent-sdk from 0.3.332 to 0.3.337 ([#275](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/275)) ([f86c6da](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/f86c6daa5e808ea644530cb6a8aa0b6097502767))

## [0.67.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.67.0...core-v0.67.1) (2026-12-10)


### Bug Fixes

* **deps:** bump ai from 7.0.177 to 7.1.1 ([#273](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/273)) ([28a8641](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/28a86412b47406ff18dc21782dab75e94a3e4978))

## [0.67.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.66.0...core-v0.67.0) (2026-12-10)


### Features

* **core:** ask before keeping a ChatGPT sign-in ([#277](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/277)) ([194d4da](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/194d4dac9e6249b697200a0b5866077ff13696c1))

## [0.66.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.65.0...core-v0.66.0) (2026-12-10)


### Features

* **core:** count limits over the session and save them ([#271](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/271)) ([aa7929f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/aa7929f5af14916edb36b5688929131992a990c0))

## [0.65.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.64.0...core-v0.65.0) (2026-12-09)


### Features

* **core:** wait for Start after setup ([#269](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/269)) ([ba81ce5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/ba81ce51c3bbc623bf3266fc75219b399bcb3ff7))

## [0.64.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.63.0...core-v0.64.0) (2026-12-09)


### Features

* **core:** set up the model apart from starting a run ([#267](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/267)) ([fff194f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/fff194fd4f6c1511e985baf2aa5e9fc852d90254))

## [0.63.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.62.0...core-v0.63.0) (2026-12-09)


### Features

* **core:** list the actions that act now in the status ([#265](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/265)) ([23f6648](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/23f664858e9d956f0fc2c824d3222fb32f57a1ae))

## [0.62.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.61.0...core-v0.62.0) (2026-12-08)


### Features

* **core:** serve the control layer to the bridge window ([#261](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/261)) ([cdd42b4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/cdd42b4ba4f6697cbb8ba056f0061785757831ea))

## [0.61.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.60.0...core-v0.61.0) (2026-12-08)


### Features

* **core:** show only the keys that act in the run's phase ([#259](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/259)) ([ec29a94](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/ec29a94801b700cab86c4d874925ff976ee6cb6c))

## [0.60.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.59.0...core-v0.60.0) (2026-12-07)


### Features

* **core:** add the console limits menu ([#257](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/257)) ([bfc16a4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bfc16a4abf26220418db7089876ed03da86f9862))

## [0.59.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.58.0...core-v0.59.0) (2026-12-07)


### Features

* **core:** start and stop runs with keys in the console ([#255](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/255)) ([3fbc729](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/3fbc72929b55de90bde46cea185777f546df47a1))

## [0.58.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.57.0...core-v0.58.0) (2026-12-07)


### Features

* **core:** set limits for a session ([#253](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/253)) ([c4dddcb](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/c4dddcbbc6c79fd66a60e2a19b1f2f4dda6290b8))

## [0.57.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.56.0...core-v0.57.0) (2026-12-07)


### Features

* **core:** start and stop runs from the control layer ([#251](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/251)) ([25a3e9a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/25a3e9aacf08d8f076252f538fbb16d059100766))

## [0.56.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.55.1...core-v0.56.0) (2026-12-06)


### Features

* **core:** let an archaeologist excavate ([#247](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/247)) ([11ac943](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/11ac943ddb75ab9155e3b66e78d81d6505bf6d11))

## [0.55.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.55.0...core-v0.55.1) (2026-12-06)


### Bug Fixes

* **core:** say why a unit can't go on alert or skip ([#245](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/245)) ([f7122d1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/f7122d12990d527e23e61ad96b8af9807aecc0cf))

## [0.55.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.54.0...core-v0.55.0) (2026-12-05)


### Features

* **core:** trim the state ([#242](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/242)) ([bf5f1ef](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bf5f1ef1bfb1915ed083b5aad293a9a4d981fb85))

## [0.54.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.53.0...core-v0.54.0) (2026-12-05)


### Features

* **core:** report the state size in the evaluator ([#238](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/238)) ([bf72631](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bf72631833a40468e1dddf78ef4d396fc548d768))

## [0.53.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.52.1...core-v0.53.0) (2026-12-05)


### Features

* **core:** log the state size per turn ([#236](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/236)) ([0f4b4b4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/0f4b4b4ddc6895202f5984f95099f3c51ca69fcd))

## [0.52.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.52.0...core-v0.52.1) (2026-12-05)


### Bug Fixes

* **core:** say when a unit can't take orders because it shares its tile ([#233](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/233)) ([0d7e53c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/0d7e53c563b54d927cc949d1fb9d2ae014a36aec))

## [0.52.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.51.0...core-v0.52.0) (2026-12-04)


### Features

* **core:** write the game's replay data when the bridge stops ([#231](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/231)) ([4c7415d](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/4c7415d94ad0de6da20739fafd03c1589479ead8))

## [0.51.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.14...core-v0.51.0) (2026-12-04)


### Features

* **core:** write the final metrics when the game ends ([#228](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/228)) ([31df158](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/31df15816c8518eec9a1ebada35c11a0f92b2f6d))

## [0.50.14](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.13...core-v0.50.14) (2026-12-04)


### Bug Fixes

* **core:** play a turn whose signal comes while the last one ends ([#226](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/226)) ([17887d3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/17887d33028c837854a5e4fd7230fac89d152b8b))

## [0.50.13](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.12...core-v0.50.13) (2026-12-04)


### Bug Fixes

* **core:** send the ChatGPT plan's cache key as a session-id header ([#224](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/224)) ([9da8631](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9da86316908930b8412b42aacde8f34d8c029693))

## [0.50.12](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.11...core-v0.50.12) (2026-12-04)


### Bug Fixes

* **core:** make model calls hit the prompt cache ([#222](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/222)) ([015e93a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/015e93ad92d3520b6dd7f44892521703ce5a61cb))

## [0.50.11](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.10...core-v0.50.11) (2026-12-04)


### Bug Fixes

* **core:** stop the run on a stopped turn, and retry model outages ([#220](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/220)) ([33223ad](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/33223ad65b6036e61e3e737d8df24bd182ccda86))

## [0.50.10](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.9...core-v0.50.10) (2026-12-03)


### Bug Fixes

* **core:** log a plan's usage limit once, with one period ([#217](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/217)) ([e0a74ee](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e0a74eeaab051ad18b9ee27abfffc085854466f6))

## [0.50.9](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.8...core-v0.50.9) (2026-12-03)


### Bug Fixes

* **core:** have the agent answer AI leader screens, during and between turns ([#215](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/215)) ([db0cb76](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/db0cb76f6603b0ca58cf3b0f299da0e183dc3574))

## [0.50.8](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.7...core-v0.50.8) (2026-12-03)


### Bug Fixes

* **deps:** bump @ai-sdk/anthropic from 4.0.107 to 4.0.112 ([#201](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/201)) ([7576d6f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7576d6fefedbf16df0a7f368af1c2fe50d0e45b4))

## [0.50.7](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.6...core-v0.50.7) (2026-12-03)


### Bug Fixes

* **deps:** bump @ai-sdk/xai from 5.0.51 to 5.0.53 ([#204](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/204)) ([214d4ea](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/214d4ea0f9fd2f85f114b8506209727d224ddbc3))

## [0.50.6](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.5...core-v0.50.6) (2026-12-03)


### Bug Fixes

* **core:** leave trade route destinations out of get_choices ([#205](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/205)) ([19b687b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/19b687be9a4838dec243c709750d8fa9bf2f0fa7))

## [0.50.5](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.4...core-v0.50.5) (2026-12-03)


### Bug Fixes

* **core:** cut a search snippet at a UTF-8 character boundary ([#199](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/199)) ([f174752](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/f174752dbb9f4c4c42d37418cf2f2f8f341ccf4e))

## [0.50.4](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.3...core-v0.50.4) (2026-12-03)


### Bug Fixes

* **core:** match a Civilopedia section ID in any case ([#197](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/197)) ([bf2f049](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/bf2f049626ac9b803cf2ed9e73ca3d25457381cd))

## [0.50.3](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.2...core-v0.50.3) (2026-12-03)


### Bug Fixes

* **core:** read only decisions.jsonl in the decision tools ([#195](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/195)) ([17db096](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/17db09641879f83554c4d9e553f8ae40ce08b556))

## [0.50.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.1...core-v0.50.2) (2026-12-03)


### Bug Fixes

* **core:** replace whole files through a temporary file ([#193](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/193)) ([12531db](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/12531db0bec2cb3df8e8b52d0b177eae28b0ccbe))

## [0.50.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.50.0...core-v0.50.1) (2026-12-02)


### Bug Fixes

* **core:** keep each stash read's commands together ([#189](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/189)) ([9b9b356](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/9b9b3568631dea3946af055d3cfbace61c9e4a1e))

## [0.50.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.49.2...core-v0.50.0) (2026-12-02)


### Features

* **core:** evaluate a game from several log files ([#187](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/187)) ([5bf7054](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5bf70544336ebb175c70741bea3094da5875aa44))

## [0.49.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.49.1...core-v0.49.2) (2026-12-02)


### Bug Fixes

* **core:** play the saved run mode without a terminal ([#185](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/185)) ([15e046c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/15e046cb52c44cedfa48345a7db742c7b3559a61))

## [0.49.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.49.0...core-v0.49.1) (2026-12-01)


### Bug Fixes

* **core:** end the turn cleanly after a congress vote ([#183](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/183)) ([77a84e9](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/77a84e93552f487dd38ade463f4845172f06b852))

## [0.49.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.48.0...core-v0.49.0) (2026-12-01)


### Features

* **core:** test the bridge through public calls, and fail lint on test-only exports ([#179](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/179)) ([0ffa4e6](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/0ffa4e611499b32cea28fad2b7f797be888dce6d))

## [0.48.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.47.0...core-v0.48.0) (2026-12-01)


### Features

* **core:** serve the governor tree ([#177](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/177)) ([1a05aff](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1a05aff379730b7ef6e223d16ae377bd00f3d277))

## [0.47.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.46.0...core-v0.47.0) (2026-12-01)


### Features

* **core:** report what each action changed ([#175](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/175)) ([0465fe4](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/0465fe494e6fd88da21336a606f80b2c7a67a2d3))

## [0.46.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.45.0...core-v0.46.0) (2026-11-30)


### Features

* **core:** add the preset launcher ([#173](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/173)) ([dacad88](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/dacad881cc62a32cd66cb9e3454b875e4b391406))

## [0.45.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.44.0...core-v0.45.0) (2026-11-29)


### Features

* **core:** report the exit to the main menu ([#171](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/171)) ([1bf232b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1bf232baa729a2414104b1e855c2d45a8f84f660))

## [0.44.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.43.0...core-v0.44.0) (2026-11-29)


### Features

* **core:** add the evaluator ([#169](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/169)) ([303b038](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/303b03804a3a369f9f582ad8fdf04c14c6b24e6e))

## [0.43.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.42.0...core-v0.43.0) (2026-11-29)


### Features

* **core:** add the era and victory progress to the metrics ([#166](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/166)) ([12b089e](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/12b089ed9b30446564a51969154dcbd7f39261e3))

## [0.42.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.41.0...core-v0.42.0) (2026-11-29)


### Features

* **core:** add yields and empire counts to the metrics ([#164](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/164)) ([535ffbd](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/535ffbd29f0e94a0a1ffe3aa8b37d1652c021444))

## [0.41.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.40.0...core-v0.41.0) (2026-11-28)


### Features

* **core:** add the metrics line ([#162](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/162)) ([6bdc0c6](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/6bdc0c64e4fc335e637cc430b6d802697d859889))

## [0.40.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.39.0...core-v0.40.0) (2026-11-28)


### Features

* **core:** run Claude agents through the Agent SDK ([#160](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/160)) ([6c48261](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/6c48261c6f954e1d3ec4762aaefc829b3eaa0a0c))

## [0.39.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.38.0...core-v0.39.0) (2026-11-27)


### Features

* **core:** add the stop key and spending limits ([#158](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/158)) ([03869e0](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/03869e06f37f6c82e9b6e49650e23d3ac2ff91fa))

## [0.38.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.37.0...core-v0.38.0) (2026-11-27)


### Features

* **core:** warn when quick movement or quick combat is off ([#156](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/156)) ([e7480c1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e7480c16e1d63fb430ee8e65f1ccd79010f2d2f0))

## [0.37.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.36.0...core-v0.37.0) (2026-11-27)


### Features

* **core:** add auto-explore to unit actions ([#154](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/154)) ([ca47000](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/ca4700033625f582f55dead20f38ceb987e9d094))

## [0.36.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.35.0...core-v0.36.0) (2026-11-27)


### Features

* **core:** force the end turn at the turn limit ([#151](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/151)) ([1347943](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/13479431ccd4d448fdd3cc91bf334da25f2c364b))

## [0.35.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.34.0...core-v0.35.0) (2026-11-27)


### Features

* **core:** add turn limits ([#149](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/149)) ([ab911fe](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/ab911fe13380ce7a8c0addc286331ffbb75ce89b))

## [0.34.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.33.2...core-v0.34.0) (2026-11-27)


### Features

* **core:** play turn after turn ([#147](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/147)) ([624f068](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/624f068d0c60b1fe77d4f4c5721997ef0c8390b2))

## [0.33.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.33.1...core-v0.33.2) (2026-11-26)


### Bug Fixes

* **deps:** bump @ai-sdk/anthropic from 4.0.106 to 4.0.107 ([#141](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/141)) ([b9c3142](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b9c3142dbb69757703f227d8586eb749ef6c2a58))

## [0.33.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.33.0...core-v0.33.1) (2026-11-26)


### Bug Fixes

* **deps:** bump @ai-sdk/google from 4.0.122 to 4.0.124 ([#139](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/139)) ([7dd836b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7dd836b62eda310929132b9f68e3c0c701ad3ebe))

## [0.33.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.32.0...core-v0.33.0) (2026-11-26)


### Features

* **core:** add the agent loop ([#143](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/143)) ([80138ef](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/80138ef35b3ab9302c7dd601f990e179742fc562))

## [0.32.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.31.0...core-v0.32.0) (2026-11-26)


### Features

* **core:** add xAI as a provider ([#137](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/137)) ([cd3841f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/cd3841fb3984bea3046951318f6aa99edc15112e))

## [0.31.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.30.0...core-v0.31.0) (2026-11-25)


### Features

* **core:** run agents on a ChatGPT plan ([#134](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/134)) ([fe92290](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/fe922906654a5682aa944554678061db5d574cf6))

## [0.30.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.29.0...core-v0.30.0) (2026-11-23)


### Features

* **core:** add the run mode menu ([#132](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/132)) ([7bb9759](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7bb9759294bfac389884a8fd719f3862d1908df5))

## [0.29.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.28.0...core-v0.29.0) (2026-11-23)


### Features

* **core:** add plan and journal memory ([#129](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/129)) ([39afefb](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/39afefbbb49971767335b97dc30d1c380418f8fc))

## [0.28.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.27.0...core-v0.28.0) (2026-11-21)


### Features

* **core:** add the neutral personality and the balanced sweat level ([#126](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/126)) ([641e87f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/641e87fd323c595151d66889e50babba9c714706))

## [0.27.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.26.0...core-v0.27.0) (2026-11-21)


### Features

* **core:** add the model client ([#124](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/124)) ([fa95557](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/fa95557c3b874c80506dcd33ea303cd6a705cd57))

## [0.26.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.25.1...core-v0.26.0) (2026-11-20)


### Features

* **core:** add the current turn to the state ([#120](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/120)) ([759a9a9](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/759a9a9e57bd8dea91afb0a1dccbad6a28317fb2))

## [0.25.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.25.0...core-v0.25.1) (2026-11-20)


### Bug Fixes

* **core:** say which way the map's coordinates run ([#118](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/118)) ([6f4664e](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/6f4664e828bbdf6ef0ab3315d1ac067c2ca78d43))

## [0.25.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.24.4...core-v0.25.0) (2026-11-20)


### Features

* **core:** add tribal village rewards to the events ([#116](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/116)) ([ccb2552](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/ccb2552d20303daa36d4ed2e27825c71d97606b0))

## [0.24.4](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.24.3...core-v0.24.4) (2026-11-19)


### Bug Fixes

* **core:** keep the characters of localized text ([#114](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/114)) ([50e8ac3](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/50e8ac3aa87531ae5a89770899eb27b9461ac07f))

## [0.24.3](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.24.2...core-v0.24.3) (2026-11-19)


### Bug Fixes

* **core:** cancel moves whose destination can't be reached ([#112](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/112)) ([3cca664](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/3cca664f246eb6237935af0d0158a231a1487ae3))

## [0.24.2](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.24.1...core-v0.24.2) (2026-11-19)


### Bug Fixes

* **core:** say when to retry a move with no route ([#110](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/110)) ([1ff8a7f](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1ff8a7f05dc4a29bc968b0abc07027dd389062a8))

## [0.24.1](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.24.0...core-v0.24.1) (2026-11-19)


### Bug Fixes

* **core:** allow end turn after the game cancels it ([#106](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/106)) ([e9c11dc](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e9c11dc30968a9ad8d58516bd6f1687e4c68e0b3))

## [0.24.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.23.0...core-v0.24.0) (2026-11-19)


### Features

* **core:** add the MCP server ([#103](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/103)) ([0fc9d72](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/0fc9d72149905baf5436ae3abfc94f38be20178d))

## [0.23.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.22.0...core-v0.23.0) (2026-11-18)


### Features

* **core:** add the Civilopedia lookup ([#97](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/97)) ([0ef7040](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/0ef7040a104a1c975a4ce6abfd54c3df21e6adf6))

## [0.22.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.21.0...core-v0.22.0) (2026-11-15)


### Features

* **core:** close the popups for agent players ([#95](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/95)) ([e9cd023](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e9cd023af6504ab3c3f06c571b3d13df5412f90d))

## [0.21.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.20.0...core-v0.21.0) (2026-11-14)


### Features

* **core:** add the diplomacy session state and action ([#93](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/93)) ([7f50af1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/7f50af1731d3e69014d9ff3a37f862525f303178))

## [0.20.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.19.0...core-v0.20.0) (2026-11-12)


### Features

* **core:** add the deal and end turn actions ([#91](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/91)) ([a9037e0](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/a9037e0b48ee337bc3e4bbd34519ccdf9bc1c1ae))

## [0.19.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.18.0...core-v0.19.0) (2026-11-12)


### Features

* **core:** add the nuclear actions ([#89](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/89)) ([2f4bafc](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2f4bafc34e9e9995606716885a724ebd7792cba9))

## [0.18.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.17.0...core-v0.18.0) (2026-11-12)


### Features

* **core:** add the city fate, espionage, congress, and dedication actions ([#85](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/85)) ([80d509a](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/80d509a9454f800cd56116f834471b070243b1ec))

## [0.17.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.16.0...core-v0.17.0) (2026-11-11)


### Features

* **core:** add the great work and artifact actions ([#83](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/83)) ([1c25896](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/1c25896276b865edf91031d6d6a0621dbccdbc9e))

## [0.16.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.15.0...core-v0.16.0) (2026-11-11)


### Features

* **core:** add the religion, governor, great person and envoy actions ([#81](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/81)) ([edfe3ab](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/edfe3ab87de89a976fab87d981d836eea6f5cd6b))

## [0.15.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.14.0...core-v0.15.0) (2026-11-10)


### Features

* **core:** add the research, civic, policy, and government actions ([#79](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/79)) ([e4dec27](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/e4dec2711bdbfaa3cedf10bf9fc62346b9912c1a))

## [0.14.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.13.0...core-v0.14.0) (2026-11-08)


### Features

* **core:** add the city actions ([#72](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/72)) ([2b756f5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/2b756f52aa0c3f1deaa2521a2eab3305ba5230ba))

## [0.13.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.12.0...core-v0.13.0) (2026-11-07)


### Features

* **core:** clean the game's icons, colors, and new lines from its text ([#70](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/70)) ([ffbf535](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/ffbf5354b4ee8530741ca0e4c9728d4e15600844))

## [0.12.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.11.0...core-v0.12.0) (2026-11-07)


### Features

* **core:** add the great work and map layer state ([#67](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/67)) ([b8d42ff](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b8d42ff562a0cb83381764343ad471e780e54273))

## [0.11.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.10.0...core-v0.11.0) (2026-11-07)


### Features

* **core:** add the unit and city details to the state ([#65](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/65)) ([43e0f96](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/43e0f9648df76dac90197077f6b0aa86abb468f7))

## [0.10.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.9.0...core-v0.10.0) (2026-11-07)


### Features

* **core:** add the trade route and espionage state ([#63](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/63)) ([6813b1c](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/6813b1c416ba595b3d5e07b78865a08e62a46fb9))

## [0.9.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.8.0...core-v0.9.0) (2026-11-06)


### Features

* **core:** add the trade route, great person, religious unit, and spy actions ([#59](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/59)) ([92e8bca](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/92e8bca030a255976c0e3260f403594f2bb25d96))

## [0.8.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.7.0...core-v0.8.0) (2026-11-05)


### Features

* **core:** add the unit job actions ([#56](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/56)) ([df0f511](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/df0f511b4404f430ba64a8f8a76d2cbb9ec4fd7b))

## [0.7.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.6.0...core-v0.7.0) (2026-11-05)


### Features

* **core:** add the unit actions ([#45](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/45)) ([30462d5](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/30462d5e3b44922a942b867f083e8346ccb14906))

## [0.6.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.5.0...core-v0.6.0) (2026-10-30)


### Features

* **core:** add blockers, choices, trees, and the scoreboard ([#34](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/34)) ([b4f5840](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/b4f5840630c654ad787fc6bd5d398dcaafecb5ca))

## [0.5.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.4.0...core-v0.5.0) (2026-10-25)


### Features

* **core:** add the state serializer ([#31](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/31)) ([0a3be3b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/0a3be3bd7bf2c39694e0838cc838cc228f4112be))

## [0.4.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.3.0...core-v0.4.0) (2026-10-24)


### Features

* **core:** add the load signal ([#29](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/29)) ([d471a2e](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/d471a2eb5ea951c8ce44cd2f5dcdcd265b07a33a))

## [0.3.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.2.0...core-v0.3.0) (2026-10-24)


### Features

* **core:** add the config file and structured logs ([#27](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/27)) ([6f5024b](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/6f5024b4da03689bc2f3f00e89ed8a6d31a67d5d))

## [0.2.0](https://github.com/CameronBourque/frozen-lion-sentient-systems/compare/core-v0.1.0...core-v0.2.0) (2026-10-22)


### Features

* **core:** add turn signal and resync ([#19](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/19)) ([60fd0c1](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/60fd0c1e84bddac8c373f850b1dcda4e4443325f))

## 0.1.0 (2026-10-21)


### Features

* **core:** add tuner client ([#13](https://github.com/CameronBourque/frozen-lion-sentient-systems/issues/13)) ([5fda180](https://github.com/CameronBourque/frozen-lion-sentient-systems/commit/5fda1807ed6533d3fd1d258c3f14a601c247b73a))
