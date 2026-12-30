# Design

How each part of the system works. Each file ends with a `## Decisions` table that records why the design is that way.

| File | Covers |
| --- | --- |
| [architecture/](architecture/README.md) | The hops from agent to game, the turn signal, the core boundary rule, the player list, and held requests |
| [core/](core/README.md) | Core: the in-game core mod and the external bridge |
| [agents/](agents/README.md) | The agent players mod: slots, turn loop, cover card, narration, messaging, sweat level |
| [advisors.md](advisors.md) | The read-only advisors mod (later project) |
| [memory.md](memory.md) | Agent memory files and checkpoint IDs for reloads and branching saves |
| [decision-support/](decision-support/README.md) | Code and formats that narrow an agent's choices and cut its token use |
| [knowledge-files.md](knowledge-files.md) | Concept guides, civ notes, personalities, and sweat files |
| [testing.md](testing.md) | Test presets, the test matrix, scenario tests, and playtests |
| [evaluation/](evaluation/README.md) | The metrics line, the agent numbers, relative measures, and the targets for each sweat level |
| [distribution.md](distribution.md) | How users install, launch, and set up the mods and bridge |
| [versioning.md](versioning.md) | Package versions, bump rules, the release flow, and runtime version checks |
