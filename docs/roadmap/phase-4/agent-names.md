# Agent names in the feed

Show which agent took each action and wrote each note, and which one waits to call its model again. Part of [phase 4](README.md).

With two agents, the [feed](../../design/core/bridge-window/control/views.md#feed-view) mixes their actions and notes with no name on them. A status line for each agent comes with [phase 5](../phase-5/README.md).

## Tasks

1. **Names.** Add a function to the core mod that lists each agent player with its leader's name. Read it when a game is ready and on each connect, and put the list in the status. Commit: `feat(core): list the agents and their leaders`.
2. **Feed.** Give each action and note its leader's name in `src/control/views/feed-rows.ts`, and draw it in the window and the console. With one agent in the game, show no name. Commit: `feat(core): name the agent in the feed`.
3. **Retry notice.** The status holds one [model wait](../../design/core/bridge-window/control/session.md#model-link) for all agents, so any agent's next call clears it. Keep one for each agent, and name the agent in each notice. Commit: `fix(core): keep each agent's model wait`.

## Done when

In a game with two agents, each action and note names its leader in both front ends. While one agent waits to call its model again, its notice stays as the other agent plays. A game with one agent looks as it does today.

## Record

- [design/core/bridge-window/control/views.md](../../design/core/bridge-window/control/views.md#feed-view): the name in the feed view.
- [design/core/bridge-window/control/session.md](../../design/core/bridge-window/control/session.md#model-link): one wait for each agent, in place of the one link.
- [design/core/mod/game.md](../../design/core/mod/game.md): the function that lists the agents.
