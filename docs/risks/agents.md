# Agent risks

What could make the agents play worse, know too much, or cost more tokens. See the [risks index](README.md).

- **Game state is large.** Impact: Too much state makes turns slow and expensive. In the MVP gate run the state grew from 13,835 bytes on turn 1 to about 177,000 once the map was revealed, and the tiles were half of it.

  Each byte costs about 0.4 tokens, and each model call sends the turn's state again, so the tokens per turn grew from 248,000 to over 1,000,000.

  Fallback or mitigation: Trim the state, and order it for the cache. Tiles as rows cut the state by a third on turn 103. Facts go through `read_civilopedia`. Tracked in: [testing.md](../design/testing.md#state-size), [prompt.md](../design/agents/prompt.md#across-turns), [mvp-gate/](../findings/agent-runs/mvp-gate/README.md#pauses).
- **No sweat is hard to steer.** Impact: Models default to reasonable play. Fallback or mitigation: Tune from logs, decision records, and playtests. Tracked in: [sweat-level.md](../design/agents/sweat-level.md).
- **Some map-reveal mods change game data.** Impact: A reveal could leak information to an agent. Fallback or mitigation: Pick a rendering-only reveal and test it. Tracked in: [cover-and-spectator.md](../design/agents/cover-and-spectator.md#map-reveal), [phase 5](../roadmap/phase-5/README.md).
- **The Civilopedia's text is written for human players.** Impact: It leans on context a player brings, such as the screens, the icons, and play experience, so an agent may misread a rule or miss a number that only the screen shows.

  Fallback or mitigation: The lookup gives the row's stats beside the text. Concept guides fill the gaps that the phase 2 games show. Tracked in: [knowledge-files.md](../design/knowledge-files.md#layers), [findings/civilopedia.md](../findings/civilopedia.md#titles-and-text).
- **Some modded civs have thin Civilopedia text.** Impact: Generated notes for those civs are weaker. Fallback or mitigation: Overrides, and better Civilopedia entries from mod authors. Tracked in: [knowledge-files.md](../design/knowledge-files.md#civ-notes).
