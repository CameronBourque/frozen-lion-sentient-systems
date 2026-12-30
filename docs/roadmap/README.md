# Roadmap

The work runs in phases. Each phase ends at a gate, a test that must pass before the next phase starts.

Phase 1 serves the game as MCP tools, the MVP is phase 2, and phase 3 gives the bridge a window. Phase 4 adds several agents, and phase 5 gives each one its own setup. Phase 6 ends in the first release, phase 7 improves how the agents play, and phase 8 is the advisors mod.

Each phase is a folder. When work on a phase starts, we break it into step files. See [rules/docs.md](../rules/docs.md#roadmap).

| Phase | Gate | Status |
| --- | --- | --- |
| [0: Prove the bridge](phase-0/README.md) | From the bridge, list your cities and move one unit | Done |
| [1: Agent tools over MCP](phase-1/README.md) | From Claude Code, play 10 turns of a single-player game through the MCP server, with a `reason` on every action | Done |
| [2: MVP, one agent finishes a game](phase-2/README.md) | One agent plays a full single-player game against the native AI with no manual help | Done |
| [3: Bridge GUI](phase-3/README.md) | You set up a single-agent game, start it, stop it, and resume it from the bridge window, without a terminal | Done |
| [4: You and several agents](phase-4/README.md) | You play against two agents in a hosted game and in a local one, each with at least one reload to an earlier save | In progress |
| [5: A setup for each agent](phase-5/README.md) | Two agents play one game on different providers, and a swap of their setups during the game survives a reload | Not started |
| [6: Full game support, spectating, and release](phase-6/README.md) | A nontechnical user installs, sets up, and watches an agent-only game without editing a file | Not started |
| [7: Personalities and play quality](phase-7/README.md) | Agents with different sweat levels and personalities play visibly different games | Not started |
| [8: Advisors mod](phase-8/README.md) | A player follows an advisor's advice over a full game and judges it as good | Not started |
