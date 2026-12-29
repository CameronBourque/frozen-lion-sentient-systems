# Agent prompt

How the bridge builds an agent's prompt: a system prompt from the parts that stay the same for the whole game, and a turn message from the parts that change each turn. The code is `src/agents/prompt.ts` in the bridge.

## Public calls

The file exports these functions, and everything else in it is private.

- **`systemPrompt(knowledge, profile)`** runs once per agent. It joins `rules/play.md`, the personality file, and the sweat level file from the [knowledge files](../knowledge-files.md#file-layout), in that order. It returns the text and any warnings.
- **`turnMessage({ state, memory, journalEntries, again })`** runs each turn. It joins these parts, in order:
  1. the turn number, and on a [turn started again](turn-loop/README.md#one-turn), a line that says it is still the same turn and asks for `end_turn` again,
  2. the plan from [memory](../memory.md#memory-files),
  3. the newest journal entries, oldest first, up to the config file's `journalEntries`, with a line that says how many it left out,
  4. last turn's [decision records](turn-loop/decision-records.md) that have no result yet, each with its id,
  5. each end-turn blocker with the `get_choices` key that resolves it, and the units that need orders,
  6. the rest of the state as compact JSON, with the [tiles as rows](#tile-rows). The state part leaves out the turn and the blockers, so each fact appears once.

  An empty plan or journal names the tool that fills it. With no open decision records, the message leaves their part out.

The agent loop passes them to `callModel` as the system prompt and the first message.

Later steps add these parts:

- the game's text for the agent's civ and leader, from [knowledge-files.md](../knowledge-files.md#civ-notes), in the system prompt,
- the concept guides, civ notes, and chosen opening, as more files in the system prompt,
- the attacks on the agent's units and cities since its last turn, in the turn message, as [phase 6](../../roadmap/phase-6/README.md#scope) plans,
- the wake triggers from [standing orders](../decision-support/standing-orders.md#wake-triggers), in the turn message.

## System prompt

`systemPrompt` takes no state, so the system prompt is the same on every turn, and the provider's prompt cache keeps it between calls.

## One state per turn

The turn message holds the state from the start of the turn, and the bridge sends it once.

Each later model call in the turn sends the same conversation with the new tool calls and their results added at the end. The system prompt and the turn message stay the same, so the provider's prompt cache keeps the state for the whole turn.

The bridge doesn't replace the state or add a new copy after each action. A state that changes in place would end the cache at the state on every call, and a new copy after each action would add a full state per action.

Each action's result holds the records it changed and the blockers after it, as [changes.md](../core/mod/actions/changes.md) says. The agent reads the state again with `get_state` only when a decision needs something those results don't show, as the rules of play say.

### Across turns

Between turns, the prompt cache keeps only the system prompt and the tools. A provider caches a prefix, up to the first byte that differs. The turn message starts with the turn number, the memory, and the decisions, which change every turn, so each turn's first call pays for the whole state again.

Phase 4 orders the state for the cache, in [cache-ordered-state.md](../../roadmap/phase-4/cache-ordered-state.md).

The parts that rarely change, such as the terrain, features, and resources of known tiles, would come first and in a fixed order, with newly seen tiles added at their end. The parts that change each turn would follow. The agent still gets the whole state.

The [MVP gate run](../../findings/agent-runs/mvp-gate/README.md#pauses) measured the cost: each turn's first call read only 9,472 tokens from the cache, and the rest of its input, up to 61,000 tokens a turn, was new. A rerun of its autosaves with the new order measures the saving.

## Tile rows

The tiles are half the state or more, so the model gets them as rows, not as one object per tile. `modelState` in `src/state/state.ts` writes them, for the turn message and for `get_state`, and `state_size` measures the state in this form.

The core mod and the state's schema keep one object per tile.

`tiles` holds `columns`, the field names once, and `rows`, one for each revealed tile in plot index order:

- A row's values follow the columns: `x`, `y`, `terrain`, `visible`, `continent`, `appeal`, `feature`, `owner`, `resource`, `improvement`, `route`, and `district`. The columns most tiles have come first.
- A row stops after its last value, and `null` marks a missing value before it.
- A type loses its prefix, such as `TERRAIN_`, because the column names its kind. A type with another prefix, as a mod may add, stays whole.
- `visible` is 1 or 0.
- The fields that few tiles have, such as tourism, a pillaged improvement or route, and fallout, go in an object at the end of the row.

The [rules of play](#rules-of-play) say how to read a row, and that a Civilopedia page needs the prefix back. On two saved states of a Huge map, the rows were 62% and 64% smaller than the tile objects.

## Profile

An agent's profile is the names of its personality and sweat level files. The [lobby](slot-type/agent-option.md) will set them, and resolves **Random** to a personality when the game starts. Until it has its dropdowns, every agent gets `neutral` and `balanced`.

A name with no file gets a warning and falls back to `neutral` or `balanced`.

## Rules of play

The rules of play name tools, such as `end_turn`. A test checks that each tool name in `rules/play.md` exists on the MCP server, so a renamed tool fails the test.

## Decisions

| Decision | Reason |
| --- | --- |
| One public call for the system prompt and one for the turn message | They change at different rates, so the loop builds the system prompt once and warns once. The tests go through the public calls, so the parts inside can change freely |
| `systemPrompt` takes no state | A system prompt that changes each turn loses the prompt cache |
| The system prompt is a list of knowledge files | Each later part, such as a concept guide or a civ note, is one more file in the list |
| The rules of play are a knowledge file | Tuning them is a text change with no code change, like a personality |
| A missing personality or sweat level falls back to the default with a warning | A typo or a removed file shouldn't stop a game |
| The state goes into the turn message as the same JSON `get_state` returns | The model reads one format |
| The tiles go to the model as rows under their column names, and stay objects in the core mod and the schema | The keys and prefixes repeated on every tile were most of their bytes. The [MVP gate run](../../findings/agent-runs/mvp-gate/README.md#pauses) tripled its tokens per turn as they grew. The core mod and the schema stay as they are |
| The state part leaves out the turn and the blockers | Each fact appears once in the turn message |
| A turn started again says so in the turn message | The turn number stays the same, and a model that isn't told takes it for the next turn and counts every later turn one too high |
| Memory goes in the turn message, not the system prompt | The plan and journal change during a game. In the system prompt, each change would end the prompt cache for the rules and the profile |
| The journal part holds the newest entries up to a cap set in the config file | The whole journal grows every turn, and every entry costs tokens on every later turn. Users can trade tokens for more of the agent's past |
| The state goes in once per turn, and the agent reads it again only when it needs to | The provider's prompt cache keeps one unchanged state for the whole turn. A state per action costs a full state each time |
