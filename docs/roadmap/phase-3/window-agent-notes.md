# Window agent notes

Show the agent's notes in their own tab of the window's feed: its plan, its journal entries, and its decisions and their results. Part of [phase 3](README.md).

The feed was built for two lists, with one that can turn off. This step makes each list a row of one table, so the notes list and its off state come from the table, not from a third special case.

## Tasks

1. **Typed note events.** The `plan`, `journal`, `decision`, and `decision_result` records join `LOG_EVENTS` in `src/log-events.ts` at `ACTION_LEVEL`, each with its fields. `src/mcp/memory-tools.ts` writes them with `logEvent`.

   The page then reads their fields from one definition, as it reads an `action` record's.

   Each gains `failure`, which says why the note wasn't saved, and is left out when it was, as an action's is. A `decision_result` gives one failure for an unknown decision id and another for a write that failed. Commit: `feat(core): log why an agent's note wasn't saved`.
2. **Notes list.** `src/control/feed-lists.ts` holds the feed's lists in one table: each list's name and the events it takes. `feedListOf` looks a record's event up in it, and a record of any other event goes in `logs`.

   `createFeed` builds its lists from the table, not from their names.

   The table adds `notes`, which takes the four note events and keeps the newest 500 as the others do. The `feed` event sends it.

   The bridge and the page split records by the same table, so the notes leave **Logs**. Commit: `feat(core): keep the agent's notes in their own feed list`.
3. **Notes tab.** A **Notes** tab after **Agent actions** lists each note's local time, its kind, and its text: the plan from `update_plan`, the entry from `add_journal_entry`, the decision and its reason from `record_decision`, and the result from `record_result`.

   A note that wasn't saved is marked, with its failure under the text.

   The table gains the level that writes each list's events. Each tab is off while the log level is quieter than its list's level, and says why. The notes are written at `ACTION_LEVEL`, so **Notes** is off with **Agent actions**.

   While the chosen tab is off, the frame shows **Logs**. Commit: `feat(core): show the agent's notes in the bridge window`.

## Done when

In a running game, **Notes** shows each plan, journal entry, decision, and result within a second of its log line, and **Logs** no longer lists them. A `record_result` with an unknown id shows in **Notes**, marked, with the reason.

With `logLevel: info`, **Notes** is off with **Agent actions**, and the frame shows **Logs**.

## Record

- [design/core/bridge-window/page/feed/](../../design/core/bridge-window/page/feed/README.md): the list table, the notes list, the **Notes** tab, and each tab's off state.
- [design/core/bridge-window/control/control-api.md](../../design/core/bridge-window/control/control-api.md): the `feed` event's lists.
- [design/core/bridge/logs.md](../../design/core/bridge/logs.md): the note events at the `decisions` level, and their `failure`.
