# Window agent notes

Show the agent's notes in their own tab of the window's feed: its plan, its journal entries, and its decisions and their results. Part of [phase 3](README.md).

## Tasks

1. **Notes list.** `feedListOf` in `src/control/feed-lists.ts` puts the `plan`, `journal`, `decision`, and `decision_result` records in a third list, `notes`, which keeps the newest 500 as the others do.

   The `feed` event sends it, and the bridge and the page split records by the same rule, so the notes leave **Logs**. Commit: `feat(core): keep the agent's notes in their own feed list`.
2. **Notes tab.** A **Notes** tab after **Agent actions** lists each note's local time, its kind, and its text: the plan from `update_plan`, the entry from `add_journal_entry`, the decision and its reason from `record_decision`, and the result from `record_result`.

   A note that couldn't be written to the agent's memory is marked.

   The notes are written at the `decisions` level, as the actions are, so **Notes** is off with **Agent actions** below it. Commit: `feat(core): show the agent's notes in the bridge window`.

## Done when

In a running game, **Notes** shows each plan, journal entry, decision, and result within a second of its log line, and **Logs** no longer lists them. With `logLevel: info`, **Notes** is off with **Agent actions**, and the frame shows **Logs**.

## Record

- [design/core/bridge-window/status-view.md](../../design/core/bridge-window/status-view.md): the notes list, the **Notes** tab, and its off state.
