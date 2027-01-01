# Phase 4: local game steps

The done steps of [phase 4](../README.md) that test and build a local game, which needs no connection.

## Deals and wars in a local game

Pull request: docs: test deals and wars in a local game.

It found that deals, wars, and peace work for agents in a local game, and that an AI's request to an agent can stop the round.

- **Deals.** A deal sent the normal way between human players never arrives. One written on its receiver's turn can be accepted and refused, between you and an agent and between two agents.
- **Wars.** An agent's war begins on its own turn, with that agent as the local player.
- **Peace.** An AI or a city-state answers at once. Peace between human players has to be written on the receiver's turn, as a deal does.
- **AI requests on the agent's turn.** The agent reads and answers them.
- **AI requests while the AIs play.** The round stops until the session closes, and the agent can't read the request. A hosted game makes it a notification.
- **Agents in computer slots while the AIs play.** The round doesn't stop, but the native AI makes promises and deals for them.

Where the results live:

- Deals are in [findings/actions/diplomacy/local-game-deals.md](../../../findings/actions/diplomacy/local-game-deals.md).
- Wars, peace, and AI requests are in [findings/actions/diplomacy/local-game-wars.md](../../../findings/actions/diplomacy/local-game-wars.md).

## Notices in a local game

Pull request: docs: test notices in a local game.

It found that the mod can tell you of an agent's offer or war, and that an AI's deal can stop a local game's round for good.

- **Notices to you.** The mod can send the game's own diplomacy notification. A click opens the leader screen, where you accept or refuse a deal or a peace, after three patches to the game's screens.
- **What an AI asked.** Only the local player can read a request that comes while the AIs play. The mod can close any other agent's request at once, and that agent can't answer it later.
- **An AI's deal.** Sent to a human player who isn't the local player, it stays pending whatever the answer, and the AI's turn never ends.

Where the results live:

- Notifications and the leader screen are in [findings/actions/diplomacy/local-game-notices.md](../../../findings/actions/diplomacy/local-game-notices.md).
- AI requests and deals are in [findings/actions/diplomacy/local-game-wars.md](../../../findings/actions/diplomacy/local-game-wars.md#ai-requests-while-the-ais-play).
- What the core mod does with an offer is in [design/agents/deals-and-wars.md](../../../design/agents/deals-and-wars.md).

## Long local game

Pull request: docs: test a long local game.

It found that late rounds of a local game work without a fix that keeps your panels, and why each switch between players pauses a late game.

- **Rounds.** Scripted rounds on turns 96 to 111 lost no seat, with two and four agents. A round's switches paused the game for about 14 s with two agents, and 23 s with four.
- **The pause.** Part of it is a script of the Barbarian Clans mode. With that script's color calls skipped, two agents' switches paused a round for about 8 s. The rest is in the game's engine, and is longer with the call that keeps your fog of war.
- **Your screen.** Your map, fog of war, camera, and minimap can stay yours. An agent's orders don't start your turn again.
- **Your panels.** Each of the three games with the panels override crashed or froze within four rounds. Without it, the agents' top panel, notifications, and turn button show for about 5 s a round.
- **Not tested.** A person playing late rounds, a city founded with the color calls skipped, and whether the stalls of 9 to 21 minutes still come.

Where the results live:

- The round times are in [findings/tuner/turns/late-turn-ends.md](../../../findings/tuner/turns/late-turn-ends.md#in-a-local-game).
- Your screen is in [findings/tuner/local-screen.md](../../../findings/tuner/local-screen.md).
- The pause is in [findings/lua/computer-slots/switch-pause.md](../../../findings/lua/computer-slots/switch-pause.md).
- The crashes and the freeze are in [findings/lua/computer-slots/stall-cause.md](../../../findings/lua/computer-slots/stall-cause.md).
- The stall risk is in [risks/games.md](../../../risks/games.md).

## DLL in local games

Pull request: feat(agents): load the local game DLL in local games.

The agent players mod asked for a second DLL, the local game DLL, at each start and load of a local game. That DLL is gone, because a local game now [takes a hosted game's mode](../../../findings/tuner/local-game-mode.md).

The checks ran in a running game on Windows on 2026-12-31, on DirectX 11, in new games. Scripts played the seats, so no model played.

- **The request.** The hooks were on before the loading screen's button, in a new local game and after a load. A hosted game and an ordinary one never loaded the DLL.
- **Both DLLs.** Denouncements went out at once in a hosted game and in a local one. The local game played from turn 1 to 6, and the hosted one from turn 1 to 4.
- **One wrong hash.** Only the local game hooks stayed out, and denouncements still went out at once.
- **Not tested.** An AI's request in these games, a local game with only you and the native AI, DirectX 12, and a game with a real agent.

Where the results live:

- Why no local game needs a DLL now is in [design/agents/dll/hooks.md](../../../design/agents/dll/hooks.md#decisions).
- The games are in [findings/dll/status.md](../../../findings/dll/status.md#both-dlls-in-one-game).

## Local game

Pull request: feat(agents): start a local game when hosting fails.

**Start** and **Load** in the lobby start a local game when a hosted one can't start. It takes a hosted game's mode, so it plays with any rules and needs no DLL. The local game DLL is gone, and the diplomacy DLL is an optional extra.

The checks ran in a running game on Windows on 2027-01-01, on DirectX 11. Scripts played the seats, so no model played.

- **With Steam offline.** New games played to turn 4 or later in each turn style, with two agents in human seats.
- **From one kind to the other.** A hosted game's save went on as a local game, and a local game's save as a hosted one.
- **Load Game in the pause menu.** With Steam offline, it loaded a hosted game's save from a local game, with the mouse.
- **Rules.** Rounds ended with the standard rules, Rise and Fall, and Gathering Storm.
- **Other DLL mods.** DeDesync and Civ6 Performance (Full) each ran beside a local game.
- **Deals.** With the mouse, you accepted an agent's gift, refused its deal, and accepted its peace, each from its notification. Its war on you showed once, with its name.
- **Not tested.** A load from a hosted game whose connection dropped, because Steam can't go offline while a game runs. A PC with no internet, and a game with a real agent.

Where the results live:

- The games are in [findings/tuner/local-game-mode.md](../../../findings/tuner/local-game-mode.md#results).
- How a game starts and loads is in [design/agents/slot-type/game-modes.md](../../../design/agents/slot-type/game-modes.md#starts-and-loads).
