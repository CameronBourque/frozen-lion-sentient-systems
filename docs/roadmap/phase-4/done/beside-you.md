# Phase 4: agents beside you

The done steps of [phase 4](../README.md) that let agents take their turns beside you. Part of the [done steps](README.md).

## Held requests

Pull request: feat: hold an agent's requests until its switch.

While you're the local player, core passes an agent's end turn, concert, and peace with a major civ to the agent players mod. That mod keeps them until the switch to the agent, and sends them with the end turn last. A war begins at once.

The checks ran on Windows on 2026-12-29, with the switches made through the tuner.

- **Hold.** Two agents' peace offers, a concert, and their end turns returned `held: true`. Your turn stayed active until you ended it.
- **Send.** After each switch, one call sent all of that agent's requests. AI 4 accepted peace, AI 5 refused it, the concert played, and both turns ended. The next turn began with every seat human.
- **Peace, then another request.** The first check lost a concert sent right after a peace. A second check, with the fix, passed.
- **Votes.** Both agents voted in one World Congress session, and it closed.
- **Installed mod.** In a new hosted game, it held and sent both agents' end turns. In the saves, which are older than the mod, its script ran through the tuner.
- **Not tested.** A held peace or concert with the installed mod, and any hold in a local game.

Where the results live:

- The rules are in [design/architecture/held-requests.md](../../../design/architecture/held-requests.md).
- How an action is held is in [design/core/mod/actions/README.md](../../../design/core/mod/actions/README.md#results), and the held end turn and peace are in [turn.md](../../../design/core/mod/actions/turn.md) and [deals.md](../../../design/core/mod/actions/deals.md#propose-peace).
- What happens when the requests go out is in [findings/actions/held-requests.md](../../../findings/actions/held-requests.md), and the war operation is in [human-seat-wars.md](../../../findings/actions/diplomacy/human-seat-wars.md#war).

## Agents' turn ends

Pull request: feat(agents): end the agents' turns after yours.

Once you've ended your turn, the agent players mod switches to each agent that has ended its own, sends its held requests and its end turn, and gives your seat back. Core sends no turn signal for a turn that an agent has ended.

The checks ran on Windows on 2026-12-29, in new hosted games of the installed mod, with a script giving the end turns.

- **Turn styles.** Ten rounds with two agents ended in each style, with every seat human at each turn start. In at least half of them, an agent ended after you. In the last 5 dynamic rounds, an agent was at war with you.
- **Defeat.** A round with an agent defeated as the local player ended in your seat, and the next two rounds went on. The game over screen showed for that agent, which [your own screen](your-screen.md#your-own-screen) fixed.
- **Turns that begin again.** The mod ended each one again, yours and an agent's, in 9 rounds with simultaneous turns.
- **World Congress.** The first check found that the mod ended the session before anyone could vote. With the fix, you and both agents voted, with simultaneous turns and one at a time.
- **Not tested.** Late rounds with the installed mod, a Special Session, a session with dynamic turns, and rounds that a model plays.

Where the results live:

- The rules are in [turn-ends.md](../../../design/agents/turn-loop/turn-ends.md), and the turn signal is in [design/architecture/held-requests.md](../../../design/architecture/held-requests.md#agents-that-are-done).
- The rounds are in [findings/tuner/human-seats.md](../../../findings/tuner/human-seats.md#what-we-know-now), and the turns that begin again in [early-turn-end.md](../../../findings/tuner/turns/early-turn-end.md#orders-after-the-end).
- The session is in [findings/actions/human-seat-choices.md](../../../findings/actions/human-seat-choices.md#votes-in-a-session).

## Agent orders beside you

Pull request: feat: let agents act beside you.

An agent's order can make your turn active again after you end it. The agent players mod then ends it again, unless you cancelled. The tools of an outside MCP client act for each agent in turn, and never for you.

The checks ran on Windows on 2026-12-29, in new hosted games of the installed mod with two agents. A script gave the orders and the end turns, and called the MCP tools over HTTP.

- **Your ended turn.** Each round ended with no second end turn from you, in all three turn styles, and with an agent at war with you in the dynamic one.
- **Your cancel.** Your turn stayed active, also with an agent's order right behind the cancel. A real click and the Enter key were checked with a test mod, before the build.
- **A queued move that stops short.** Your turn stayed active, also when an agent acted at that same moment.
- **World Congress.** You voted first, then each agent ordered and voted, in all three turn styles. Your votes were the requests of the congress screen, sent by the script.
- **MCP client.** It played agent 1, then agent 2, and got an error once both were done. In a game with no agents, it played your seat.
- **Not tested.** Rounds that a model plays, a Special Session, and late rounds.

Where the results live:

- The rule for your turn is in [turn-ends.md](../../../design/agents/turn-loop/turn-ends.md#your-turn), and the player that the tools act for is in [game.md](../../../design/core/mod/game.md#player).
- The turns are in [reopened-turns.md](../../../findings/tuner/turns/reopened-turns.md#your-turn-ended-again-by-the-mod), and the session is in [human-seat-choices.md](../../../findings/actions/human-seat-choices.md#votes-in-a-session).

## Two agents in one game

Pull request: fix(core): write the metrics once per game turn.

One bridge plays two agents at once. It writes each game turn's metrics once, names the player on each agent's log records, and counts only the measured agent's model calls in the report.

A turn signal also carries how often the turn began again, so a reconnect during a World Congress session doesn't lose a turn.

The check ran on Windows on 2026-12-29, in a hosted game from the lobby. A model played two agents for 10 turns, and a script ended your turns.

- **Turns.** Each agent played each turn once, also when you ended your turn first.
- **Reconnect and load.** A lost connection on turn 4 and a load on turn 7 both came while the agents played, and the run went on after each.
- **Metrics, report, and logs.** The metrics had one line for each player each turn, the report counted one agent's calls, and each agent's records had its `player`.
- **Not tested.** A reconnect during a World Congress session in a running game, which only the automated tests cover, a person in your seat, and late rounds.

Where the results live:

- The turns, the waits, and the checks are in [findings/agent-runs/beside-you.md](../../../findings/agent-runs/beside-you.md#a-game-from-the-lobby).
- The signals are in [turn-signal.md](../../../design/agents/turn-loop/turn-signal.md), and the count is in [lines/turns.md](../../../design/core/mod/lines/turns.md#turn-events).
- The metrics rule is in [metrics-line.md](../../../design/evaluation/metrics-line.md#turns-and-failures), the counted calls are in [reliability.md](../../../design/evaluation/skill-measure/reliability.md#records-and-turns), and the `player` field is in [logs.md](../../../design/core/bridge/logs.md).

## A report for each agent

Pull request: feat(core): measure each agent in the evaluation report.

The evaluation report measures every agent of a game, in one JSON file and one Markdown file. With several agents, the Markdown starts with a table that compares them, and then has a section for each.

The checks ran on 2026-12-29, on the logs of games played before.

- **Two agents.** The report on the 10 turns of the step before has a section for each agent. It counts 44 model calls for one and 37 for the other, which add up to the log's 81.
- **One agent.** The report on the MVP gate game has the same numbers and the same Markdown as before.
- **Not tested.** A game where an agent is defeated, which only the automated tests cover.

Where the results live:

- The report's fields, its sections, and the players it measures are in [report.md](../../../design/evaluation/skill-measure/report.md).
- How the records are split between agents is in [reliability.md](../../../design/evaluation/skill-measure/reliability.md#records-and-turns).

## Player names

Pull request: feat: name every player.

Every person and every agent has a name, in the lobby, the game, and the feed. An agent has the name that you type in the lobby, or else its leader's.

The checks ran on Windows on 2026-12-29, in hosted games. A scripted model played the agents, so no provider was called.

- **Game.** With you, another person, and two agents, each of the four had a name on turn 1, and the same one after a save and a load.
- **Lobby.** Each row has a name box. A name typed for an agent reached the UI and the gameplay side. Two agents with none got their leaders' names, and an AI got no name.
- **Feed.** Each action and note of two agents named its agent.
- **Retry notice.** One agent's model call failed. Its notice stayed for the whole 30 s wait while the other agent played its turn, then went.
- **Not tested.** The feed and the notice in the window and the console during a game. The check read them from the bridge's shared views, and sample records showed the layout of both.

Where the results live:

- The names in the lobby and of each agent's seat are in [design/agents/slot-type/agent-option.md](../../../design/agents/slot-type/agent-option.md#names).
- How the game holds and shows a name is in [findings/tuner/player-names.md](../../../findings/tuner/player-names.md).
- The function that returns an agent's name is in [design/core/mod/game.md](../../../design/core/mod/game.md), and the name on each record is in [design/core/bridge/logs.md](../../../design/core/bridge/logs.md).
- The name in the feed is in [design/core/bridge-window/control/views.md](../../../design/core/bridge-window/control/views.md#feed-view), and one wait for each agent is in [session.md](../../../design/core/bridge-window/control/session.md#model-link).
- What the notifications say is in [design/agents/deals-and-wars.md](../../../design/agents/deals-and-wars.md#what-agents-send).

## Agent visibility

Pull request: fix(core): give agents beside you their own visible tiles.

While you're the local player, each agent's state has the tiles, units, and continents that its own player sees now, and its actions accept them. An agent also sees the stealthy units that it has found.

The checks ran on Windows on 2026-12-30, in a hosted save on turn 96 with player 0 as the local player.

- **Tiles and units.** Player 1's next state listed the tiles and the barbarian that a new knight uncovered, and its attack went through.
- **Continents.** Player 1's list left out one that only others had found.
- **Stealthy units.** Its state listed a privateer once a frigate moved beside it, and its attack on another went through. It listed no rival spy.
- **Not tested.** Turns that a model plays, and the stealthy unit check after a restart. It was sent to the running game.

Where the results live:

- The rules are in [state.md](../../../design/core/mod/state.md#visibility), and the script is in [design/core/mod/README.md](../../../design/core/mod/README.md#gameplay-script).
- The findings are in [agent-reads.md](../../../findings/tuner/agent-reads.md#visibility), [stealthy-units.md](../../../findings/state/stealthy-units.md), and [continents.md](../../../findings/state/continents.md#the-state).
