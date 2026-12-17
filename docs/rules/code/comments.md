# Comment rules

What a comment says and where it goes, in every language. [lint.md](lint.md) says which of these rules lint checks. Part of the [code rules](README.md).

Most code should read without comments. Name things so they explain themselves. How and why the code works lives in its design doc, as [docs.md](../docs.md#design) says, so a comment links there instead of explaining.

- **Keep every comment to one line.** This includes the file header. A thought that needs two lines belongs in a doc.
- **Start each file with a header that links its doc.** The doc is the design file that explains the file, or for a script, the rule doc that describes it. Name the file's job in a few words when the line has room.
- **Comment only a reason the doc can't hold.** Such a reason belongs to one line of code, such as a quirk of a game call. Put the comment on the line before it, and link the finding that records the quirk.
- **Don't comment a function.** Its name and signature say what it does, and its design doc says why. When a function is hard to read, rename it or split it.
- **Name a test for what it checks.** A test keeps a comment only for a quirk, as any other code does.
- **Keep data shapes out of comments.** This includes the fields that a test fake reads from its data. The zod schemas in `packages/core/bridge/src/` are the home of the core mod's JSON shapes.

  Give a field a `.describe()` note when its name doesn't say what it means, such as how it is rounded or which screen it matches. Link to the schema from the code.
- **Keep examples out of comments.** Write them as tests.
- **Name the game's function, not its line numbers.** When code copies a game function, name the function and its file in the design doc or finding. Line numbers go stale when the game updates, and the name still finds the code.
- **Keep comment lines to 80 characters or fewer.**
