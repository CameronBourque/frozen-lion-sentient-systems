# Player names

Give every player a name, in the game and in the feed. Part of [phase 4](README.md).

In a hosted game, an agent's player name [is empty](../../findings/actions/diplomacy/between-human-seats.md#from-an-agent-to-you), and the lobby names no one. The [feed](../../design/core/bridge-window/control/views.md#feed-view) mixes the agents' actions and notes with no name on them.

| Player | Name |
| --- | --- |
| You | Your multiplayer name, as in an online game |
| Another person at your computer | **Player 2**, **Player 3**, and so on, which you can edit, as in hotseat |
| An agent | The name that you type in the lobby, or else its leader's name, until [phase 5](../phase-5/README.md#scope) lets it pick its own |
| An AI | None. The lobby labels it **Computer**, as the staging room does |

A game with one agent names it too.

## Tasks

1. **Test.** Set and change the names of human seats in a hosted game, as the [method](../../findings/tuner/player-names.md#method) says. Commit: `docs: test player names in human seats`.
2. **People.** Give each other person's seat a default name in [`NICK_NAME`](../../findings/tuner/player-names.md#what-we-know-now), with a box in the lobby to edit it. Number the default names again when a seat changes, as hotseat does, but count from you, so the first is **Player 2**. Clear the name when the seat becomes an agent's or an AI's.

   Your own row keeps saying that it is yours, because the game gives your name only once it hosts. Commit: `feat(agents): name the people in the lobby`.
3. **Agents.** When a game loads, give each agent's seat that has no name its leader's name, then [broadcast it](../../findings/tuner/player-names.md#changing-a-name-in-a-running-game). The lobby doesn't know a random leader yet.

   A seat with a name keeps it, so a load keeps a picked name. Commit: `feat(agents): name each agent after its leader`.
4. **Records.** Add one function to the core mod that returns an agent's name: its nickname, or its leader's name when that is empty.

   Read it at the start of each turn, and with the player that an MCP client acts for. Put the name on each action and note record. Commit: `feat(core): log each agent's name`.
5. **Feed.** Show the record's name on each action and note in `src/control/views/feed-rows.ts`, and draw it in the window and the console. A record with no name shows its player ID. Commit: `feat(core): name the agent in the feed`.
6. **Retry notice.** The status holds one [model wait](../../design/core/bridge-window/control/session.md#model-link) for all agents, so any agent's next call clears it. Keep one for each agent, and name the agent in each notice. Commit: `fix(core): keep each agent's model wait`.
7. **Name boxes.** Show a name box in every row of the lobby, and line it up with the dropdowns. You can name an agent there. Your box and an AI's are off. Commit: `feat(agents): show a name box for every player`.

## Done when

In a hosted game with you, another person, and two agents, the lobby and the game show a name for each of them, before and after a load.

Each action and note names its agent in both front ends, with one agent in the game too. While one agent waits to call its model again, its notice stays as the other agent plays.

## Record

- [findings/tuner/player-names.md](../../findings/tuner/player-names.md): the test's results.
- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#what-agents-send): the notifications name the agent, because its seat has a name.
- [design/agents/slot-type/agent-option.md](../../design/agents/slot-type/agent-option.md): the names in the lobby, and the name of each agent's seat.
- [design/core/mod/game.md](../../design/core/mod/game.md): the function that returns an agent's name.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the name on each record.
- [design/core/bridge-window/control/views.md](../../design/core/bridge-window/control/views.md#feed-view): the name in the feed view.
- [design/core/bridge-window/control/session.md](../../design/core/bridge-window/control/session.md#model-link): one wait for each agent, in place of the one link.
