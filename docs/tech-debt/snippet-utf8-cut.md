# Search snippet cut

A Civilopedia search snippet is cut at byte 200, which can split a character in a game whose language uses letters outside ASCII.

This debt blocks no phase or step. It matters once agents play in a language other than English.

## Now

- `GetFirstSentence` in `packages/core/mod/Scripts/SentientSystemsCore_CivilopediaSearch.lua` cuts a sentence longer than `MAX_SNIPPET`, 200 bytes, with `sentence:sub(1, MAX_SNIPPET)` and adds "...".
- A cut inside a UTF-8 character leaves a broken byte, which the bridge decodes as a replacement character in the `snippet` field.
- `Split` in `SentientSystemsCore_Json.lua` already moves a cut back past UTF-8 continuation bytes, `0x80` to `0xBF`.
- The other `:sub(1, ...)` calls in the core mod's scripts cut type names and prefixes, which are ASCII, or compare a whole prefix, so the snippet is the only cut that can split a character.

## Proposal

Move the cut back past continuation bytes, as `Split` does. Share one function for both, such as a `SentientSystems_CutText(text, bytes)` in `SentientSystemsCore_Text.lua`, so the rule lives in one place.

## Questions

- Does `Split` move to the shared function too, or keep its own loop, since it cuts many pieces from one text?

## Done when

A snippet never ends inside a UTF-8 character, and a Lua test cuts text with a character that spans the 200th byte.
