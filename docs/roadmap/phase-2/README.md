# Phase 2: MVP, one agent finishes a game

The minimum viable product is the full agent loop playing a whole single-player game. The loop calls the model and the MCP tools from [phase 1](../phase-1/README.md) itself, so no one prompts it. Every later phase builds on it.

**Gate.** One agent plays a full single-player game against the native AI with no manual help.

## Starting point

Phase 1 is done. The MCP server serves the state, the action API, and the lookup as tools, and Claude Code has played 10 turns through them.

Design: [core/](../../design/core/README.md), [agents/turn-loop.md](../../design/agents/turn-loop/README.md), [memory.md](../../design/memory.md), [testing.md](../../design/testing.md), [knowledge-files.md](../../design/knowledge-files.md).

## Steps

The `#` column sets the order, and a step's file has no number. A step is one pull request, and its tasks are its commits. Steps that share a pull request have the same title.

The finished steps are in [done/](done/README.md).

| # | Step | Covers | Pull request title | Status |
| --- | --- | --- | --- | --- |
| 1 | Model client | The Vercel AI SDK behind one interface, and the model picker | `feat(core): add the model client` | Done. See [models.md](done/models.md#model-client) |
| 2 | Personality and sweat level | The neutral personality, the balanced sweat level, and the prompt | `feat(core): add the neutral personality and the balanced sweat level` | Done. See [agent.md](done/agent.md#personality-and-sweat-level) |
| 3 | Memory and decision records | Plan and journal files, their tools, and decision records | `feat(core): add plan and journal memory` | Done. See [agent.md](done/agent.md#memory-and-decision-records) |
| 4 | Run mode menu | A file for each provider and the run modes in the picker, with only the API key working | `feat(core): add the run mode menu` | Done. See [models.md](done/models.md#run-mode-menu) |
| 5 | ChatGPT plan | The subscription token mode for OpenAI: sign-in, token refresh, and plan calls | `feat(core): run agents on a ChatGPT plan` | Done. See [models.md](done/models.md#chatgpt-plan) |
| 6 | xAI provider | xAI as a fourth provider in the API key mode, for Grok models | `feat(core): add xAI as a provider` | Done. See [models.md](done/models.md#xai-provider) |
| 7 | Agent loop | The MCP tools for the model, one agent turn, and the turn signal | `feat(core): add the agent loop` | Done. See [turn-loop.md](done/turn-loop.md#agent-loop) |
| 8 | End turn | Wait for the turn to change, a turn that starts again, and a game load | `feat(core): play turn after turn` | Done. See [turn-loop.md](done/turn-loop.md#end-turn) |
| 9 | Turn limits | Retries per action, actions per turn, and time per turn | `feat(core): add turn limits` | Done. See [turn-loop.md](done/turn-loop.md#turn-limits) |
| 10 | Forced end turn | Another try after a blocked end turn, and a forced end at a limit | `feat(core): force the end turn at the turn limit` | Done. See [turn-loop.md](done/turn-loop.md#forced-end-turn) |
| 11 | Auto-explore | An `explore` order in `unit_action` for the model, and a `wake` that stops it | `feat(core): add auto-explore to unit actions` | Done. See [turn-loop.md](done/turn-loop.md#auto-explore) |
| 12 | Game options | Warn when quick movement or quick combat is off | `feat(core): warn when quick movement or quick combat is off` | Done. See [turn-loop.md](done/turn-loop.md#game-options) |
| 13 | Stopping and spending limits | The stop key, a turn count, and cost limits per turn and per run | `feat(core): add the stop key and spending limits` | Done. See [turn-loop.md](done/turn-loop.md#stopping-and-spending-limits) |
| 14 | Anthropic Agent SDK runner | The agent runner, and the Anthropic Agent SDK runner behind a flag | `feat(core): run Claude agents through the Agent SDK` | Done. See [models.md](done/models.md#anthropic-agent-sdk-runner) |
| 15 | Metrics line | A line with each player's score after each agent turn, for the baseline | `feat(core): add the metrics line` | Done. See [metrics.md](done/metrics.md#metrics-line) |
| 16 | Yield and empire metrics | Yields, military strength, cities, population, techs, and civics | `feat(core): add yields and empire counts to the metrics` | Done. See [metrics.md](done/metrics.md#yield-and-empire-metrics) |
| 17 | Era and victory metrics | The era, era score, age, and progress toward each victory | `feat(core): add the era and victory progress to the metrics` | Done. See [metrics.md](done/metrics.md#era-and-victory-metrics) |
| 18 | Skill measure | How strong and reliable the agent's play is, apart from the sweat level targets | `docs: add the skill measure` | Done. See [evaluation.md](done/evaluation.md#skill-measure) |
| 19 | Evaluator | `npm run evaluate`, which writes the skill measure report for a game | `feat(core): add the evaluator` | Done. See [evaluation.md](done/evaluation.md#evaluator) |
| 20 | Front-end probe | How the front end starts a game, and how the bridge follows it | `feat(core): report the exit to the main menu` | Done. See [front-end.md](done/front-end.md#front-end-probe) |
| 21 | Preset launcher | A script that starts a test preset from the main menu | `feat(core): add the preset launcher` | Done. See [front-end.md](done/front-end.md#preset-launcher) |
| 22 | Action changes | Action results that carry the records the action changed | `feat(core): report what each action changed` | Done. See [actions.md](done/actions.md#action-changes) |
| 23 | Smoke test | Pass the smoke test preset, and record the first baseline | `docs: record the smoke test` | Done. See [runs.md](done/runs.md#smoke-test) |
| 24 | MVP gate | Pass the MVP gate preset, and measure the state size, the cost, and the baseline | `docs: record phase 2 results` | Done. See [runs.md](done/runs.md#mvp-gate) |
| 25 | [Close out phase 2](close-out.md) | Update the docs, and play 10 turns on the released executable | `docs: record phase 2 results` | |

The model client, personality and sweat level, memory, run mode menu, ChatGPT plan, xAI provider, and skill measure steps don't need the game, so they can run beside the steps that do.

## Commits and pull requests

Each task in a step file is one commit, and the task names its subject line. Each commit holds its own tests and passes `npm run lint`, `npm run coverage`, `npm run typecheck`, and `npm run check-docs` by itself.

A commit that finds a fact also updates the finding or design file in the step's `## Record`.

Pull requests are squash-merged, so each PR title becomes one commit on `main`. Titles follow [rules/commits.md](../../rules/commits.md).

In the smoke test and MVP gate steps, each code change gets its own `fix:` or `feat:` PR before the step's results PR, because a `docs:` title would drop its version bump.
