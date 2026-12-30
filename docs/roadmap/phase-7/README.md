# Phase 7: Personalities and play quality

This phase makes agents distinct and better. It adds personalities, all sweat levels, civ notes, fuller memory, deep reviews, and the narrator and messaging panels.

**Gate.** In playtests, agents with different sweat levels and personalities play visibly different games. Compare the victory type pursued, wars declared, and districts built.

## Scope

- Personality and sweat level dropdowns per slot, beside the **Agent** option that [phase 4](../phase-4/README.md) adds
- Personality files and concept guides
- Descriptions for every [sweat level](../../design/agents/sweat-level.md)
- Civ notes for Gathering Storm civs, generation and cache for other civs, and the `overrides/` folder
- Relationships memory and journal compaction
- Deep strategic reviews with a stronger model
- The decision support parts that the smoke test and MVP gate records point to, and the scenario tests that measure them. See [decision-support/](../../design/decision-support/README.md) and [testing.md](../../design/testing.md#scenario-tests)
- An evaluations tab in the [bridge window](../../design/core/bridge-window/README.md), to look at a game's [report](../../design/evaluation/skill-measure/report.md) once the game is over
  - The bridge writes the report itself after a game over. Today only `npm run evaluate` does, from log files that you name
  - The tab compares the game's agents, a defeated one too, and says who won and how
  - Reports of earlier games stay in the tab, so you can compare runs
- Messaging panel and `send_message`
- Narrator panel in the game UI
- An action that joins or rejects an emergency, for `ENDTURN_BLOCKING_EMERGENCY_NEEDS_ATTENTION`, tested with Rise and Fall alone once the test matrix adds it. See [choices/emergencies.md](../../findings/choices/emergencies.md#questions)
- Tune the recommended models in the model picker from more testing
- Run the test matrix for the other rulesets

Design: [knowledge-files.md](../../design/knowledge-files.md), [agents/sweat-level.md](../../design/agents/sweat-level.md), [agents/narration-and-messaging.md](../../design/agents/narration-and-messaging.md) (includes an open question for this phase), [memory.md](../../design/memory.md), [testing.md](../../design/testing.md#test-matrix).

## Steps

Not broken down yet. When it is, the scope items become steps, and we remove this list.
