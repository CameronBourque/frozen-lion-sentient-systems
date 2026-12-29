# Testing

Tests use fixed presets with a fixed map seed, so a rerun shows whether a change helped or the agent got lucky. Scenario tests check one hard moment from a save. Playtests judge fun and advice quality.

## Presets

| Preset | Map | Players | Speed and difficulty | Seeds | Other settings |
| --- | --- | --- | --- | --- | --- |
| Smoke test | Duel, Pangaea | One agent, one AI | Online, Settler | Map seed `1796629901`, game random seed `1796629900` | Barbarians off, 0 city-states, disaster intensity 0, autosave every turn |
| MVP gate | Tiny, Pangaea | One agent, three AIs, 4 city-states | Online, Prince | Map seed `1796629911`, game random seed `1796629910` | Barbarians on, all victory types, Gathering Storm rules, no optional game modes, autosave every turn |

The smoke test is a quick game that finds the bugs that stop a game, before the MVP gate costs a full one. The MVP gate is a full game with barbarians, disasters, and every victory type, which the game sets by default.

Each preset is a file in `packages/core/bridge/presets/`, which `src/presets.ts` checks. Its `map` and `game` fields are keyed by the config IDs in [lua/front-end/game-setup.md](../findings/lua/front-end/game-setup.md), and a field left out keeps the game's default. A game type, such as a map size, is written as its type name.

`npm run preset -- <name>` sets up and starts the game from the main menu or the copyright screen, with no click.

It accepts the terms screens, reads each value back after the setup, and logs a `preset_mismatch` warning for each one the game changed.

A preset's `autosave` sets the game's autosave options. The game starts when the core mod prints `GAME_READY`, and player 0 is the agent.

## Test matrix

After phase 2, a test matrix changes one setting at a time: map size, player count, ruleset, optional game modes, and game mode.

## Scenario tests

A scenario test loads a save set at one hard moment, lets the agent play a few turns, and checks an outcome with code. A full game takes hours and mixes every decision together.

A scenario takes a few turns and tests one decision, so it shows whether a change to a prompt, a guide, a [decision helper](decision-support/helpers.md), or a [model tier](decision-support/model-routing.md#tiers) helped.

A scenario has these parts:

- a save,
- the agent's personality and sweat level,
- the number of turns to play,
- a check that code runs on the state after the last turn.

The check judges the outcome, never the moves. Grading each move takes a person and a long time, and two people grade moves differently. An outcome, such as a city that still stands, needs no judgment.

These are the first scenarios. The list is partial.

| Scenario | Save | Passes when |
| --- | --- | --- |
| Defend a city | Three enemy units next to a city with one defender | The city still belongs to the agent after 10 turns |
| Surprise war | A neighbor declares war with its army near the border | Within 2 turns, the agent has units in each threatened city |
| Pick a settle site | A settler with several sites in reach | The settler founds a city within 5 turns |
| Recover the treasury | Gold income below 0 | Gold income is above 0 within 5 turns |

A model does not give the same answer each time. Each scenario runs several times, and the result is a pass rate.

We keep only a few scenarios. Each one needs a save, and a save made for one version of the game or the core mod can break on the next. The [game review](decision-support/game-review.md#steps) turning points show which moments are worth a scenario. A save can also be set up with the tuner, such as by placing enemy units next to a city.

Scenarios run on demand, not in CI, because they need the game and cost model calls.

## Live tests

A live test checks a tool or the core mod in a running game. Claude Code calls the bridge's [MCP tools](core/mcp-server/tools.md), the same tools the agent loop calls, in place of a probe script.

1. Load a game with the tuner on.
2. Run `npm run dev` at the repo root, and choose **MCP** on the **Main menu**.
3. Open Claude Code at the repo root. `.mcp.json` points it at `http://127.0.0.1:4320/mcp`, the default `mcpPort`. Claude Code asks once before it uses the server.

With another `mcpPort` in the [config file](core/bridge/settings.md), change the URL in `.mcp.json` too. The status gives the [configuration](core/mcp-server/configuration.md) for the port the bridge serves. A probe script is still the way to test Lua that no tool runs yet.

## Bridge runs

A live check that plays turns starts a run in one of these ways, from the repo root, with a game loaded:

- **With a model.** Run `npm run dev`, pick the setup, and press `s`. To stop after a fixed number of turns, set `turnsPerSession` in `limits` in the [config file](core/bridge/settings.md). The bridge stays open after the stop, and `q` exits.
- **With no model.** Run `npm run dev -- --end-turn-only`. The run starts at once and ends each turn with force, as the [runners](agents/turn-loop/README.md#runners) say.
- **With no model and no terminal.** For a check that waits for the exit, run `cmd /c "npm run dev -- --end-turn-only < nul"`. The bridge exits when the run stops, as [launch.md](core/bridge-window/launch.md#without-a-terminal) says.

## Playtests

Code can't check fun or advice. Agent players must be more fun to play against than the native AI. Advisors must give advice that a player can follow and then judge as good or bad. Playtests with short notes after each game answer both.

## State size

Measurement sets the state size per turn. Phase 2 sends the full state, measures it, and trims. See the [risk](../risks/agents.md).

`npm run state` prints the size in bytes of the state, the choices, and each tree, and under the state and the choices, the size and share of each section, largest first. During a game, the bridge logs the state's sizes on each turn in a `state_size` record, as [logs.md](core/bridge/logs.md) says.

A section's size is its compact JSON. `npm run state` measures the state as the game sends it, and `state_size` as the model reads it, with the [tiles as rows](agents/prompt.md#tile-rows). The sections add up to a little less than the total, which includes the braces and keys around them. The sizes are in bytes, not tokens.

### Sizes on turns 24 and 403

Each part's size in bytes for the local player, in a single-player game with Gathering Storm on a Huge map (106 by 66 tiles), measured on 2026-10-29.

The turn 24 save has 19 major players, 10 of them known to the player. The turn 403 save is the late game. The map is the largest the game has, so the tiles are as big as they get. A smaller map has fewer tiles.

| Part | Turn 24 | Turn 403 |
| --- | --- | --- |
| State | 247,075 | 282,928 |
| `tiles` | 154,859 (63%) | 178,084 (63%) |
| `player` | 24,248 (10%) | 30,191 (11%) |
| `victories` | 16,682 (7%) | 17,408 (6%) |
| `greatPeople` | 10,746 (4%) | 10,664 (4%) |
| `cities` | 9,632 (4%) | 12,748 (5%) |
| `scoreboard` | 8,957 (4%) | 8,557 (3%) |
| `diplomacy` | 7,623 (3%) | 8,320 (3%) |
| `envoys` | 6,645 (3%) | 5,755 (2%) |
| `units` | 3,506 (1%) | 5,408 (2%) |
| `rivals` | 2,738 (1%) | 3,602 (1%) |
| `governors`, `religion`, `blockers`, and `proposals` | 1,180 | 1,922 |
| Choices | 71,180 | 123,742 |
| `production` | 43,671 (61%) | 84,056 (68%) |
| `purchases` | 14,700 (21%) | 17,994 (15%) |
| `governments` | 4,673 (7%) | 4,360 (4%) |
| `policies` | 3,536 (5%) | 11,360 (9%) |
| `techs`, `civics`, `governors`, `government`, `cityFates`, and `envoys` | 4,331 | 5,561 |
| Tech tree | 21,118 | 21,189 |
| Civic tree | 19,017 | 16,658 |

The tiles are the largest part of the state, at about two thirds on both turns, and the production options the largest of the choices. The state grows by about a seventh over 380 turns, and the choices by about three quarters, mostly in production and policies.

### The MVP gate game

On the MVP gate preset's Tiny map, the state grew from 13,835 bytes on turn 1 to 177,177 on turn 199, and the tiles were about half of it. Two changes set its size:

- **The trim.** Sending the [tiles as rows](agents/prompt.md#tile-rows) cut the state on turn 103 from 131,625 bytes to 90,037, and the tokens per turn by 21%.
- **The map reveal.** The Earth satellite project revealed the whole map on turn 140, and the tiles grew from 32,874 bytes to 76,359 in one turn.

Each turn's model calls send the state again, so the tokens per turn grew with it, from 248,000 in the first 70 turns to over 1,000,000 after the reveal. The sizes per era are in [findings/agent-runs/mvp-gate/](../findings/agent-runs/mvp-gate/README.md#the-game).

## Decisions

| Decision | Reason |
| --- | --- |
| Tests use fixed presets with a fixed map seed | A rerun shows whether a change helped or the agent got lucky |
| The test matrix starts after phase 2 and changes one setting at a time | A failure points at the one setting that changed |
| Scenario tests check an outcome with code, never the moves | Grading moves takes a person, and two people grade them differently |
| Each scenario runs several times and reports a pass rate | A model does not give the same answer each time |
| Only a few scenarios, run on demand | Each save needs upkeep, and each run needs the game and costs model calls |
| Live tests call the MCP tools from Claude Code, not probe scripts | They test the path the agent loop uses, and a tool needs no script of its own |
| Playtests judge fun and advice quality | Code can't check fun or advice |
| Phase 2 sends the full state, measures it, and then trims it | The state size per turn is unknown until it is measured |
