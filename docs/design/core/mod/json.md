# Core mod JSON

How the core mod encodes its replies as JSON, and how long JSON crosses the tuner in pieces. Part of the [core mod](README.md).

## JSON

`Scripts/SentientSystemsCore_Json.lua` has `SentientSystems_EncodeJson(value)`, which returns a value as JSON on one line. It encodes values by these rules:

- **Tables.** A table whose keys are 1 to n is a list, and an empty table is an empty list. Any other table is an object with sorted keys, and a number key, such as a unit ID, becomes text.

  An object that can be empty, such as the state's `victories` with every victory off, is returned as nil when it is, so the field is left out, and its schema marks it optional.
- **Numbers.** Whole numbers up to 2^53 keep every digit, other numbers keep 14 significant digits, and infinity and NaN become `null`.
- **Text.** The encoder escapes quotes, backslashes, and control characters, so text with newlines stays on one line. It writes each percent sign as `\u0025`.
- **Errors.** A function, a userdata, a boolean key, or a table that holds itself raises an error that names where, such as `value.cities[1].name`.

The game's log prints text as a printf format, where a `% s` crashed the game, so the printed text holds no `%`, and `JSON.parse` reads it back. See [findings/tuner/printing.md](../../../findings/tuner/printing.md#what-we-know-now).

## Stash

A command whose output is longer than about 2 MiB gets no reply, and the connection stops answering. The limit counts all of a command's prints together. See [findings/tuner/printing.md](../../../findings/tuner/printing.md#what-we-know-now).

So long text crosses in several commands. `SentientSystems_Stash(text)` keeps the text in pieces of at most 1,000,000 bytes, in place of any earlier stash, and prints how many there are.

The bridge then sends `SentientSystems_PrintPiece(<n>)` once for each piece and joins the pieces. After the last piece, the stash is cleared. The bridge decodes each print as UTF-8 on its own, so a piece never ends inside a UTF-8 character.

`SentientSystems_CutText(text, bytes, start)` makes that cut. It returns the longest piece of the text from `start`, or from its first byte, of at most that many bytes, moved back past UTF-8 continuation bytes, `0x80` to `0xBF`.

The stash passes each piece's start, so it copies each byte of the text once. The Civilopedia search cuts its snippets with it too.

When the byte at `start` is itself a continuation byte, the text there isn't UTF-8 and no cut keeps a character whole, so the cut stays at the bytes. Without that, the stash would cut an empty piece and never move on.

Each build replaces the stash, so `call` on the bridge's game client, in `src/game/client.ts`, runs each client's reads one at a time, from the build to the last piece. A read that fails doesn't hold up the next one.

## Decisions

| Decision | Reason |
| --- | --- |
| The error helper and the JSON encoder escape the percent sign | The game's log prints text as a printf format, so a raw `%` prints garbage, and a `% s` crashed the game. `\u0025` is plain JSON, so the bridge needs nothing for it, and an error line's `\p` sits beside its other escapes |
| The JSON encoder sorts object keys | The same state gives the same text, so tests and logs can compare it |
| An empty table encodes as an empty list | Lua can't tell an empty list from an empty object. Lists, such as units or promotions, are often empty, and objects rarely are |
| Long JSON crosses in pieces of 1,000,000 bytes, one command each, from a stash | A command whose output passes about 2 MiB gets no reply and stops the connection, however many prints it makes. The stash encodes the state once. A 1 MB print arrives in about 40 ms |
| Every cut of text that the bridge reads goes through `SentientSystems_CutText` | The bridge decodes the text as UTF-8, so a cut inside a character becomes a replacement character. The stash and the search snippet once each had their own cut, and only the stash's kept characters whole |
| The cut takes a start, so the stash cuts each piece in place | The stash once cut each piece from a copy of the rest of the text, which copied about 4.5 MB to cut 2.5 MB. A cut of its own in the stash would bring back a second cut |
| The bridge runs stash reads one at a time per client, in `src/game/client.ts`, with no timeout of their own | Only the stash needs several commands in a row, and holding the tuner queue would block the read's own commands. Each command times out, so a stuck read waits at most 10 s a piece |
