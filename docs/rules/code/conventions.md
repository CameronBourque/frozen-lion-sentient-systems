# Code conventions

How to write code in every package. Part of the [code rules](README.md).

These conventions come from `scripts/check-docs/`, the first code in the repo. Expect them to change as the bridge and the mods add code.

- **Use the standard library before a dependency.** Add a package only when the standard library can't do the job. Dev tools, such as the linter and the test runner, live in the root `package.json`.
- **Share what several files repeat.** When two files do the same thing, move it into one helper that both call, and pass in what differs as parameters. A one-line helper is fine when several files call it and its parameters change what it does.

  Inline a helper that only renames another call, and pass a function itself in place of a closure that only calls it.
- **Give each function a name of its own.** In the core mod's Lua, no two functions share a name, even local ones in different files. Name a function for what it returns, such as `GetHeldPromotions`, so a search finds the one it means.
- **Keep nesting shallow.** When loops nest three or more deep, move the inner ones into a named helper.
- **One file per concern.** Start each file with the header that [comments.md](comments.md) describes. An entry file reads the input, prints the output, and calls the other files.
- **Keep logic apart from input and output.** Functions take data and return results, so tests can pass in data without files or a network.
- **Export only what another file imports.** Test a file through its public calls, and keep its helpers private, so its insides can change without a change to its tests. [Lint](lint.md) checks the bridge for this.

  When a public call reads a file, a network, or the game, give it parameters that default to the real ones, so a test can pass fakes.
- **Put rules in tables.** When code applies a list of similar rules, write each rule as one entry with a name, an example, and its logic. Then loop over the table.
- **Name the parts of a long regex.** Build it from named strings, and test it with examples that it matches.
- **Write the character sets of a Lua pattern from `SENTIENTSYSTEMS_CHARS`.** In the mods' Lua, a pattern never uses a class such as `%a` or `%s`. The game matches the classes by the Windows code page, which splits UTF-8 text, as [lua/patterns.md](../../findings/lua/patterns.md) says.

  The sets live in `Scripts/SentientSystemsCore_Common.lua`. Add a set there, even one that only one file uses.
- **Split a line only when it helps.** Break up a line that does several steps. Keep a short chain that reads top to bottom.
