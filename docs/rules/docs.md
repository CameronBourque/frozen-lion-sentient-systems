# Doc rules

How docs are organized. These rules apply to every file under `docs/`, to package READMEs, and to `AGENTS.md`. How to write the sentences is in [writing.md](writing.md).

## Structure

- **One topic per file.** Aim for under 150 lines. If two files are always read together, merge them.
- **Keep lines to 300 characters and files to 12,000.** A line is a paragraph, a bullet, or a table row, and it holds one thought. Link targets don't count toward its length.

  A file over the limit splits by topic. A design file becomes a folder with a `README.md` index. A finding splits into findings in its topic folder.
- **Start each file with a one- or two-sentence summary.** The folder index reuses it.
- **Every folder has a `README.md` index.** The index has one row per file or subfolder. Add each new file to its folder's index.
- **Use relative links.** Readers and tools can follow them.
- **Name a doc by its path from `docs/`.** In backticks, in link text, and in code comments, write `docs/findings/game-api.md`, not `game-api.md`. A doc that isn't written yet gets a trailing `*`, such as `docs/example/new-file.md*`. Remove the `*` in the commit that adds the file.
- **Describe the present and the plan.** A doc says how things are now and what comes next. When something changes, rewrite the text to match, and remove what no longer applies, such as old versions, replaced choices, and answered questions. Git keeps the history.

## No repetition

- **Every fact has one home.** Anywhere else, link to it. Don't restate it.
- The only exception is a one-line description of what a linked doc covers. It's allowed in indexes, overviews, and package READMEs.
- When you find a duplicate, keep the most specific home and replace the other copy with a link.

Where each kind of fact lives:

| Kind of fact | Home |
| --- | --- |
| How something works | [design/](../design/README.md) |
| The fields of the core mod's JSON | The zod schemas in `packages/core/bridge/src/` |
| Why it works that way | The `## Decisions` table of that design file |
| What is true about the game or our tools, and how we checked | [findings/](../findings/README.md) |
| How to test a finding | That finding's `## Method` section |
| What to do next, and in what order | [roadmap/](../roadmap/README.md) |
| Known debt in the code and docs, and the proposed fix | [tech-debt/](../tech-debt/README.md) |
| What an MCP tool does and the fields it takes | The tool's code. [reference/](../reference/README.md) has the generated page |
| What could go wrong, and the fallback | [risks/](../risks/README.md) |
| Rules | [rules/](README.md) |
| What a term means | [glossary/](../glossary/README.md) |

## Design

- A design file explains a part's behavior and its rules by concept. The code's comments link to it instead of explaining, as [code/comments.md](code/comments.md) says.
- Name a source file or its entry function, not each helper, so a refactor inside a file leaves the doc alone.
- Don't walk through the code step by step, list counts that go stale, or describe a detail that only one helper uses. Read the code for those.

## Decisions

- Each design file ends with a `## Decisions` table with two columns: Decision and Reason.
- When a decision changes, rewrite its row and its reason to match. Don't keep the old row.

## Findings

- Findings sit in topic folders under [findings/](../findings/README.md), and each folder has a `README.md` index. Put a new finding in the folder for its topic. Make a new folder when a topic has no home, and add it to the top index.
- Each finding has one of two statuses:
  - **Confirmed.** Tested in a running game, or read directly from the game's own files.
  - **Unconfirmed.** From community sources, or a guess. Test it before code depends on it.
- Each finding notes how it was checked and when.
- Link an external source at a pinned commit or release, never a branch such as `main`, so the cited lines and sections stay where the link says. Name the short commit ID in the text.
- When a test changes a finding, update it to the new result. Don't keep the old one.
- When a question is answered, remove it from `## Questions`. Put a fact in `## What we know now` or `## Results`, and a choice in the `## Decisions` table of the design file it affects.

  A finding records facts, not decisions. Then update any doc that cites a question by its number, because the numbers shift.
- A finding file has these parts: a status line, `## Questions`, `## What we know now`, `## Method`, `## Results`, and a "Date checked" line.

## Roadmap

- Each phase is a folder, `roadmap/phase-N/`, with a `README.md` that holds the summary, the gate as one sentence, and a step table. Its `done.md` records the finished steps. When that file nears the length limit, it becomes a `done/` folder with an index and one file for each kind of step.
- **The step table's Status column is the only progress tracker.** Don't add checklists that repeat it. What each step must achieve lives in its "Done when".
- **The step table's `#` column is the only place that sets the order.** Step files have no number in their names, and docs refer to a step by its name and a link, never by its number, so inserting a step renumbers one table and no link.
- **One step is one pull request.** Split a phase into steps by what can be reviewed and released together. The step table has a PR title column, and a step's tasks are its commits. Two small steps can share a pull request, and the table says so.
- Before a phase is broken down, its README has a `## Scope` list of planned work. When work on the phase starts, the scope items become steps and the list is removed.
- Each step is its own file, `short-name.md`, in the phase folder, with:
  - a one-line summary and a link back to the phase,
  - `## Tasks`,
  - `## Done when`,
  - `## Record`, which says which findings or design files to update.
- A step's tasks are small: one commit each, described in a sentence or two. Don't give a task its own file or a step its own folder. The details live in findings and design. Turn a step into a folder only if its file passes 150 lines.
- Steps link to a finding's `## Method` instead of restating a test procedure.
- A step file exists only to get its results into findings and design. When a step is done and its `## Record` items are written, delete its file. Git keeps its history.
- **Record a finished step in the phase's `done.md`, or in the file of `done/` for its kind of step.** Add a `##` section named after the step, with its pull request, a sentence on what it delivered, and the files and sections that hold its results.

  In the step table, set its status to "Done" and link that section, such as `Done. See [setup.md](done/setup.md#load-signal)`. The details stay out of the table, so its rows stay short.
- If a step that isn't done yet links to a done step's file, copy what it needs from that file into the linking step, with whether and when each check passed. Then delete the done step's file.
- To close a phase:
  1. Check that every step's status is Done.
  2. Update its status in [roadmap/README.md](../roadmap/README.md).
  3. Update [risks/](../risks/README.md).
  4. Move what it proved into findings or design.
  5. Delete any step files that remain. In the phase README, replace the step table with a short list of what the phase proved and a link to its `done.md` or `done/` folder.

## Tech debt

- Each debt is its own file in [tech-debt/](../tech-debt/README.md), with a one-line summary and these sections: `## Now`, `## Proposal`, `## Questions`, and `## Done when`. A planned debt has `## Tasks` in place of `## Questions`.
- `## Now` says what the code or docs hold today, with paths and measurements.
- The index lists the files in the order to work on them.
- When a debt is planned, answer its questions in the file and add `## Tasks`, one task per commit, as a roadmap step does. Cut `## Proposal` to a short summary of the approach, so the details live only in the tasks.
- When a debt is fixed, move any decision into the design file it affects, then delete the debt file and its index row. Git keeps its history.

## Risks

- [risks/](../risks/README.md) has one file per topic, and each file lists its risks with their impact and fallback.
- An open question that a test can answer belongs in a finding's `## Questions`. The risk links to it.
- An open design question belongs in the design file it affects.

## Automated check

`scripts/check-docs/` checks the mechanical rules in this file and in [writing.md](writing.md): links and anchors, doc paths in backticks and link text, indexes, the required sections of findings, roadmap steps, design files, and tech debt files, the punctuation and word patterns, and file length.

Each check is its own file in `src/`, with its tests in `test/`. CI runs the check on every pull request, in the `check-docs` job of `.github/workflows/docs.yml`.

To run it locally, run `node scripts/check-docs/src/index.mjs` from the repo root. Its tests run with the other tests, as [testing.md](testing.md) describes. Lint checks the doc paths in code comments, as [code/lint.md](code/lint.md) describes.

The check skips `writing.md` for the pattern rules, because that file quotes the patterns. It reads the inflated words and metaphor nouns from the lists in `writing.md`, so edit those lists there.

A line over 300 characters or a file over 12,000 characters fails the check. A file over 150 lines gets a warning, not a failure.

A phase's `README.md` has no file limit while a step file or step folder sits beside it, because its step table grows with each finished step until the close out replaces the table with a short list. Once only `done.md` or `done/` is left, the limit applies again.

The line check skips fenced code, and leaves link targets out of a line's length, because a reader doesn't see them. The file check counts them, because an agent reads them.

The heading check reads a heading as Title Case when every ordinary word after the first is capitalized. Small words, acronyms, and names with inner capitals don't count, nor does a proper noun: a word the docs never write in lowercase. A new part after a colon or a period starts with a capital.

The pattern and length checks skip changelogs, because release-please writes them, with headings such as "Bug Fixes".

The pattern and length checks skip the generated pages in `docs/reference/`, because their text comes from the code, such as the tool descriptions that the model reads. The link checks still run on them, and the folder's `README.md` gets every check.

## Local-only docs

- A doc that must not be committed gets a note at the top that says so.
- List it in `.git/info/exclude`, which git never commits. Don't use `.gitignore`, because that file is committed.
- Don't link to it from committed docs.
- Put local scratch files, such as probe output, in `tmp/` at the repo root. List `tmp/` in `.git/info/exclude` too.
