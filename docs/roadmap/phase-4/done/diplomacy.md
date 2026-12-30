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
- The signal is in [lines.md](../../../design/core/mod/lines.md#session-signal), and the seat claim that the mod reads is in [agent-players.md](../../../design/architecture/agent-players.md#seat-claim).
- Your leader screen is in [cover-and-spectator.md](../../../design/agents/cover-and-spectator.md#leader-screen).
- What the game does is in [opening-requests.md](../../../findings/actions/diplomacy/opening-requests.md).
