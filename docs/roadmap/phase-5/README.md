# Phase 5: Personalities and play quality

This phase makes agents distinct and better. It adds personalities, all sweat levels, civ notes, fuller memory, deep reviews, and the narrator and messaging panels.

**Gate.** In playtests, agents with different sweat levels and personalities play visibly different games. Compare the victory type pursued, wars declared, and districts built.

## Scope

- Personality files and concept guides
- Descriptions for every [sweat level](../../design/agents/sweat-level.md)
- The game's text for the agent's civ and leader abilities and unique items in the system prompt, first, since the [MVP gate run](../../findings/agent-runs/mvp-gate/play.md) agent wasn't told its own bonuses. See [knowledge-files.md](../../design/knowledge-files.md#civ-notes)
- Civ notes for Gathering Storm civs, generation and cache for other civs, and the `overrides/` folder
- Relationships memory and journal compaction
- Deep strategic reviews with a stronger model
- Recommend models from testing in the model picker
- The decision support parts that the smoke test and MVP gate records point to, and the scenario tests that measure them. See [decision-support/](../../design/decision-support/README.md) and [testing.md](../../design/testing.md#scenario-tests)
- A tool that puts each policy in a slot of the right type, so the agent can call `setPolicies` without matching every slot itself
- The attacks on the agent's units and cities since its last turn, in the turn message: the attacker's unit and tile as the animation showed them, even once fog hides them, and the damage. A player gets these, and the [MVP gate run](../../findings/agent-runs/mvp-gate/play.md) lost a scout without them. The combat event needs a finding first
- Citizen focus and worked tiles in the state, with an action that changes them
- Each city's next border expansion in the state
- Gossip, and climate and disasters in the state, with the climate stage
- Game mode actions and state: the Apocalypse mode's soothsayer, the Heroes and Legends mode's heroes, the Barbarian Clans mode's clans, the Zombie Defense mode's barricades and traps, and the Monopolies and Corporations mode's corporations, which a great merchant with a charge left founds
- Diplomacy actions beyond answering a proposed deal, declaring war, and proposing peace, such as proposing other deals and sending gifts
- Messaging panel and `send_message`
- Narrator panel in the game UI
- Run the test matrix
- An action that joins or rejects an emergency, for `ENDTURN_BLOCKING_EMERGENCY_NEEDS_ATTENTION`, tested with Rise and Fall alone once the test matrix adds it. See [choices/emergencies.md](../../findings/choices/emergencies.md#questions)

Design: [knowledge-files.md](../../design/knowledge-files.md), [agents/sweat-level.md](../../design/agents/sweat-level.md), [agents/narration-and-messaging.md](../../design/agents/narration-and-messaging.md) (includes an open question for this phase), [memory.md](../../design/memory.md), [testing.md](../../design/testing.md#test-matrix).

## Steps

Not broken down yet. When it is, the scope items become steps, and we remove this list.
