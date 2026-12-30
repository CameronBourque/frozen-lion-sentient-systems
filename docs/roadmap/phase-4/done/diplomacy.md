# Phase 4: diplomacy beside agents

The done steps of [phase 4](../README.md) that let agents take part in diplomacy while you play beside them. Part of the [done steps](README.md).

## Requests that wait for an agent

Pull request: feat: let agents answer waiting requests.

After you end your turn, each agent answers the AI requests and the deals that wait for it, at its switch and before its end turn. No leader screen opens for you. An agent also keeps playing while your deal screen is open with it, and a round goes on when a request gets no answer.

The checks ran on Windows on 2026-12-30 in small hosted games, with only our mods on. A script gave the agents' answers and end turns, so no model played.

- **One round.** An agent answered an AI's troop warning and a deal from you, and no leader screen opened. In another round, two agents each accepted a deal from you.
- **No answer.** The round went on after an answer reached a limit, and after the run stopped during one. Both times the deal closed with no answer, and no gold moved.
- **No model.** With `--end-turn-only`'s runner, the request closed with no answer and the round went on. That check opened the request with a test script, before the mod did so by itself.
- **No run.** Your deal stayed on the agent's list, and the agent answered it in the next round.
- **Your session left open.** The agent answered it at its switch. At first the round hung there, because core sent no signal.
- **Not tested.** A real model's answers, an MCP client at a switch, a deal between two agents, a late game, and a local game. Only the automated tests cover the MCP client.

Where the results live:

- The rules are in [deals-and-wars.md](../../../design/agents/deals-and-wars.md#what-an-ai-sends-an-agent), and how the mod opens each request is in [turn-ends.md](../../../design/agents/turn-loop/turn-ends.md#waiting-requests).
- How the bridge has an agent answer, and what closes a request, is in [answer-turns.md](../../../design/agents/turn-loop/answer-turns.md#with-no-answer).
- The signal is in [lines/turns.md](../../../design/core/mod/lines/turns.md#session-signal), and the seat claim that the mod reads is in [agent-players.md](../../../design/architecture/agent-players.md#seat-claim).
- Your leader screen is in [cover-and-spectator.md](../../../design/agents/cover-and-spectator.md#leader-screen).
- What the game does is in [opening-requests.md](../../../findings/actions/diplomacy/opening-requests.md).

## Wars and peace from an agent

Pull request: feat: let agents choose their kind of war.

An agent declares any kind of war that the game allows, at once and with no switch, and a refusal names everything that is missing. It denounces you at once, and anyone else at its switch. When a held request fails, its events say why on its next turn.

The checks ran on Windows on 2026-12-30 in running games, with only our mods on. Scripts sent the agents' calls, so no model played.

- **Wars.** Each kind that the test games allowed began at once, on city-states too. An agent attacked right after it declared a war. A formal war followed 9 turns after its denouncement and gave you 100 grievances. The attack and that war were tested apart.
- **Refusals.** All 11 kinds were read with a missing civic, a missing denouncement, its wait, and a friendship. A deal that waits, a recent peace, and Canada's bans were checked too.
- **Denouncements.** Yours went out during your turn, and the ones of an AI and of another agent at the switches. The wait for wars was 5 turns on Marathon and on Online speed.
- **Notifications.** Each one named the agent. A click on a peace offer opened a leader screen, and accepting it ended the war.
- **Not tested.** Refusing a peace offer on that screen, a real model's use of the tools, and the icon of the denouncement's notification. The newest files were sent to the game by hand, so their load from the mod's file list wasn't seen.

Where the results live:

- The war action and its refusals are in [deals.md](../../../design/core/mod/actions/deals.md#declare-war), and the denounce action is in [denounce.md](../../../design/core/mod/actions/denounce.md).
- What you see is in [deals-and-wars.md](../../../design/agents/deals-and-wars.md#wars), and what waits for a switch is in [held-requests.md](../../../design/architecture/held-requests.md).
- What the game does is in [kinds-of-war.md](../../../findings/actions/diplomacy/kinds-of-war.md), [war-check-order.md](../../../findings/actions/diplomacy/war-check-order.md), [denouncements.md](../../../findings/actions/diplomacy/denouncements.md), and [agent-notifications.md](../../../findings/actions/diplomacy/agent-notifications.md).
