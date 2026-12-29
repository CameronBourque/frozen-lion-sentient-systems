# Phase 2: MVP, one agent finishes a game

The minimum viable product is the full agent loop playing a whole single-player game. The loop calls the model and the MCP tools from [phase 1](../phase-1/README.md) itself, so no one prompts it. Every later phase builds on it.

**Gate.** One agent plays a full single-player game against the native AI with no manual help.

The gate passed on 2026-12-06, and the phase is done.

## What it proved

- The bridge plays an agent's turns by itself. It sends the state, the memory, and the MCP tools to the model, runs the tool calls until `end_turn` goes through, and plays turn after turn, through a turn the game starts again and through a game load.
- One model client reaches Anthropic, OpenAI, Google, and xAI with an API key, and OpenAI through a ChatGPT plan. The Anthropic Agent SDK runner waits behind a flag.
- Limits on retries, actions, and time per turn force the end of a stuck turn. The stop key, a turn count, and token and cost limits stop a run.
- Each agent keeps a plan, a journal, and decision records, and plays with the neutral personality and the balanced sweat level.
- A metrics line after each agent turn records every player's score, yields, empire, era, and victory progress. `npm run evaluate` turns a game's log into the skill measure report.
- `npm run preset` starts a test preset from the main menu with no click.
- The agent played the smoke test to a culture victory on turn 91, and the MVP gate to a science victory on turn 200, with no manual help in the game and no `ERROR` lines. The runs are in [findings/agent-runs/](../../findings/agent-runs/README.md).
- The state grows to about 177,000 bytes once the map is revealed, and a game spent about 597,000 tokens a turn. [risks/](../../risks/README.md) tracks both.

The results are in [done/](done/README.md).
