# Wars and peace from an agent

Tell you about an agent's wars and peace offers, and tell the agent when a held offer fails. Part of [phase 4](README.md).

The design is in [deals-and-wars.md](../../design/agents/deals-and-wars.md#what-agents-send). Other deals from an agent come with [phase 6](../phase-6/README.md), which adds the action that proposes them.

## Tasks

1. **Failures.** When a held request fails its second check, add the reason to the agent's events for its next turn, in place of the agent players mod's log line. Commit: `feat(core): report a held request that failed`.
2. **Notifications.** The [player names](done/beside-you.md#player-names) put the agent's name in [the war notification](../../findings/tuner/player-names.md#results). Check the one for a peace offer too, and record both. Commit: `docs: check the notifications of an agent's wars and peace`.

## Done when

An agent declares war on you and on an AI in one turn, and offers you peace later. The wars begin at once, both notifications name the agent, and a click on the peace offer opens a leader screen that you can answer. A peace that is no longer allowed shows in the agent's events.

## Record

- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#what-agents-send): the notifications as built.
- [design/core/mod/state.md](../../design/core/mod/state.md): the new event.
