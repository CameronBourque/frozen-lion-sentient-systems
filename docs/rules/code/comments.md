# Comment rules

What a comment says and where it goes, in every language. [lint.md](lint.md) says which of these rules lint checks. Part of the [code rules](README.md).

Most code should read without comments. Name things so they explain themselves.

- **Start each file with a short comment on its purpose.** One to three lines.
- **Comment the reason, not the action.** Say why a line exists or which case it handles, such as a quirk of a game call. Keep it to a line or two.
- **Don't say what a function does when its name and signature do.** Comment a function only when it is hard to read, or when it has a reason or a case that the code doesn't show.
- **Put each comment where its subject is.** When a function needs a comment, put it above the function and describe the whole function. A comment about one step goes on the line before that step.
- **Keep data shapes out of comments.** This includes the fields that a test fake reads from its data. The zod schemas in `packages/core/bridge/src/` are the home of the core mod's JSON shapes.

  Give a field a `.describe()` note when its name doesn't say what it means, such as how it is rounded or which screen it matches. Link to the schema from the code.
- **Keep examples out of comments.** Write them as tests.
- **Name the game's function, not its line numbers.** When code copies a game function, name the function and its file. Line numbers go stale when the game updates, and the name still finds the code.
- **Don't repeat a document.** Link to it instead.
- **Keep comment lines to 80 characters or fewer.**
