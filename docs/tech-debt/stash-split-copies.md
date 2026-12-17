# Stash split copies the rest of the text

The core mod's stash copies the rest of the text once for each piece it cuts, so the copying grows with the square of the text's length.

This debt blocks no phase or step. Pick it up if the stash's build time matters for a large state.

## Now

- `Split` in `packages/core/mod/Scripts/SentientSystemsCore_Json.lua` calls `SentientSystems_CutText(text:sub(start), PIECE_BYTES)` for each piece. `text:sub(start)` copies every byte from `start` to the end.
- A 2,500,001-byte text copies about 4.5 MB in three pieces. A 10 MB text would copy about 55 MB in ten pieces.
- On 2026-10-24, `SentientSystems_Stash` took 1,012 ms to encode and stash 2,500,001 bytes, as [findings/tuner/printing.md](../findings/tuner/printing.md) records. How much of that time the split takes isn't measured.

## Proposal

Find each piece's end in place. `Split` sets `finish` to `start + PIECE_BYTES - 1`, then moves it back past UTF-8 continuation bytes with `text:byte(finish + 1)`, as `SentientSystems_CutText` does. It then takes `text:sub(start, finish)` once for each piece.

`SentientSystems_CutText` stays as it is, since `SentientSystemsCore_CivilopediaSearch.lua` calls it too.

## Questions

- How large does the state get late in a game? If it stays under a few MB, the copy costs too little to change.

## Done when

`Split` copies each byte of the text once, and the stash's Lua tests still pass for a text that ends inside a UTF-8 character at a piece boundary.
