# Civilopedia section case

`read_civilopedia` matches a page ID in any case, but the section ID that goes with it only in the exact case.

This debt blocks no phase or step. It costs a failed call and a retry when the model writes the section in lower case.

## Now

- `FindPages` in `packages/core/mod/Scripts/SentientSystemsCore_CivilopediaPage.lua` compares `page.pageID:upper() == pageID:upper()`, but `page.sectionID == sectionID`.
- `FindSection` in `SentientSystemsCore_CivilopediaBrowse.lua` compares section IDs in any case, so `read_civilopedia` with `sectionID: "concepts"` alone works.
- With `pageID: "INTRO"` and `sectionID: "concepts"`, `SentientSystems_LookupPage` answers that no page has the ID.
- `lookupPage` in `packages/core/bridge/src/lookup/lookup.ts` says it reads a page ID in any case, and [civilopedia.md](../design/core/mod/civilopedia.md) describes the lookup.

## Proposal

Compare `page.sectionID:upper() == sectionID:upper()` in `FindPages`, and add a Lua test for a section ID in lower case.

## Questions

- Does the error for a page ID in several sections list the section IDs in the game's case? It does today, and the model copies them, so no change seems needed.

## Done when

`SentientSystems_LookupPage` finds a page with its section ID in any case, and a test covers it.
