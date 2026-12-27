# Core

Core is the bridge, the core mod, and the app that shows the bridge window. They share one version and release together. A model reads the game and acts in it only through core.

| Folder | Contents |
| --- | --- |
| [bridge/](bridge/README.md) | The external TypeScript program |
| [mod/](mod/README.md) | The in-game Lua and `.modinfo` |
| [app/](app/README.md) | The Tauri app that shows the bridge window |

Design: [docs/design/core/](../../docs/design/core/README.md).

## Parts of a state section

A state section is one key of the table that `SentientSystems_GetState` returns. Paths are relative to this folder, and `<Name>` is the section's name. A missed part fails a test, except for the `.modinfo` lists, which a test only checks against each other, and the finding.

| Part | Where |
| --- | --- |
| Lua file | `mod/Scripts/State/SentientSystemsCore_State<Name>.lua` |
| Include line | `SentientSystems_Include` in `mod/Scripts/State/SentientSystemsCore_State.lua` |
| Key | The table in the same file |
| Import | `<ImportFiles>` in `mod/SentientSystemsCore.modinfo` |
| File entry | `<Files>` in the same file |
| Fake game feature | `mod/Test/FakeGame/<Name>.lua` |
| Register line | `FakeGame.Register` in `mod/Test/FakeGame.lua` |
| Lua test | `mod/Test/Scripts/State/SentientSystemsCore_State<Name>.test.lua` |
| Schema | `bridge/src/state/<name>.ts` |
| Schema key | The import and the key in `bridge/src/state/state.ts` |
| Key table | The key table in [design/core/mod/state.md](../../docs/design/core/mod/state.md) |
| Finding | The finding for the screen, and its row in the [findings index](../../docs/findings/README.md) |

The contract test checks the schema against the JSON that the Lua test records, so a section needs no TypeScript test.

## Parts of an action

An action is one Lua function that the bridge calls to run a request function of the game's own UI. Paths are relative to this folder. Each action step adds its rows.

| Part | Where |
| --- | --- |
| Result format | `SentientSystems_RunAction` in `mod/Scripts/Actions/SentientSystemsCore_Actions.lua`, and `ACTION_RESULT` in `bridge/src/actions/actions.ts` |
| Lua test | `mod/Test/Scripts/Actions/SentientSystemsCore_Actions.test.lua` |
| Typed function | `bridge/src/actions/<area>.ts`, which calls `sendAction` |
| Test | `bridge/test/actions/<area>.test.ts`, with a fake client |
| Recorded call | The action's name in `RECORDED` in `mod/Test/Game.lua`, in `calls` in `scripts/clean-lua-fixtures/src/index.mjs`, and in `CALLS` in `bridge/test/contract.test.ts`, which checks its JSON against `ACTION_RESULT` |
| Fake game feature | `mod/Test/FakeGame/<Name>.lua`, and its `FakeGame.Register` line in `mod/Test/FakeGame.lua` |
| Player request fake | `env.UI.RequestPlayerOperation` and `env.PlayerOperations` in `mod/Test/FakeGame/PlayerOperations.lua`, which put each request in `env.requests` |
| Research kinds | `SENTIENTSYSTEMS_RESEARCH_KINDS` in `mod/Scripts/SentientSystemsCore_Research.lua`, which the research choices, trees, and actions share |
| Government rules | The change rules, the policy check, and the unlock in `mod/Scripts/SentientSystemsCore_Government.lua`, which the government choices and the policy and government actions share |
| Religion rules | `SentientSystems_IsBeliefTaken` and `SentientSystems_GetBeliefPicks` in `mod/Scripts/SentientSystemsCore_Religion.lua`, which the religion choices and actions share |
| Great work rules | The slots, the lock, and the move rules in `mod/Scripts/SentientSystemsCore_GreatWorks.lua`, which the great works state and actions share |
| Artifact rules | `SentientSystems_GetNextArtifact` in `mod/Scripts/SentientSystemsCore_Artifacts.lua`, which the artifact choice and action share |
| City fate rules | `SentientSystems_GetCityFates` in `mod/Scripts/SentientSystemsCore_CityFate.lua`, which the city fate choice and action share |
| Escape rules | `SentientSystems_GetNextEscape` in `mod/Scripts/SentientSystemsCore_Espionage.lua`, which the spy choice and the escape route action share |
| WMD rules | The stockpile, whether a unit can launch, and a silo's targets in `mod/Scripts/SentientSystemsCore_Wmds.lua`, which the WMD launchers state and the strike actions share |
| World Congress rules | `SentientSystems_GetCongressSession` and `SentientSystems_GetCongressAvailable` in `mod/Scripts/SentientSystemsCore_WorldCongress.lua`, which the World Congress choice and actions share |
| Dedication rules | `SentientSystems_GetPendingDedication` in `mod/Scripts/SentientSystemsCore_Eras.lua`, which the dedication choice and action share |
| City command fake | `env.CityManager.RequestCommand` in `mod/Test/FakeGame/Attacks.lua`, which puts each command in `env.requests` |
| Governor rules | The panel's checks and the assignment chooser's cities in `mod/Scripts/SentientSystemsCore_Governors.lua`, which the governor choices and actions share |
| Great people rules | `SENTIENTSYSTEMS_PATRONAGE` and `SentientSystems_GetPatronage` in `mod/Scripts/SentientSystemsCore_GreatPeople.lua`, which the great people state and actions share |
| Proposal rules | `SentientSystems_GetProposedDeal` in `mod/Scripts/State/SentientSystemsCore_StateProposals.lua`, which the proposals state and the deal action share |
| Session rules | `SentientSystems_GetSessionEntry` in `mod/Scripts/State/SentientSystemsCore_StateSessions.lua`, and `SENTIENTSYSTEMS_GOODBYE` and `SentientSystems_IsDealStatement` in `mod/Scripts/SentientSystemsCore_Sessions.lua`, which the sessions state and actions share |
| Diplomacy session fake | `CopyIncomingToOutgoingWorkingDeal`, `ClearWorkingDeal`, the outgoing deal's items, `SendWorkingDeal`, `AddResponse`, `CloseSession`, and `RequestSession` in `mod/Test/FakeGame/Proposals.lua`, which put each call in `env.requests` |
| War and peace check fake | `IsDiplomaticActionValid` and `CanMakePeaceWith` on the diplomacy in `mod/Test/FakeGame/Diplomacy.lua`, with each player's `noWar` and `noPeace` reasons, and `invalid` for any other action |
| Leader screen fake | The statement and selection rows, the sessions open with each player, and the text calls in `mod/Test/FakeGame/Sessions.lua` |
| End turn fake | `env.UI.RequestAction` and `env.ActionTypes` in `mod/Test/FakeGame/EndTurn.lua`, which put each request in `env.requests` |
| Policy request fake | `RequestPolicyChanges` and `RequestChangeGovernment` on the culture in `mod/Test/FakeGame/Governments.lua`, which put each change in `env.requests` |

## Parts of a choice

A choice is one key of the table that `SentientSystems_GetChoices` returns. It has the same parts as a state section, in other folders.

| Part | Where |
| --- | --- |
| Lua file | `mod/Scripts/Choices/SentientSystemsCore_Choices<Name>.lua` |
| Include line | `SentientSystems_Include` in `mod/Scripts/Choices/SentientSystemsCore_Choices.lua` |
| Key | The table in the same file |
| Import, file entry | The `<ImportFiles>` and `<Files>` lists in `mod/SentientSystemsCore.modinfo` |
| Fake game feature | `mod/Test/FakeGame/<Name>.lua`, and its `FakeGame.Register` line in `mod/Test/FakeGame.lua` |
| Lua test | `mod/Test/Scripts/Choices/SentientSystemsCore_Choices<Name>.test.lua` |
| Schema | `bridge/src/choices/<name>.ts` |
| Schema key | The import and the key in `bridge/src/choices/choices.ts` |
| Key table | The key table in [design/core/mod/choices.md](../../docs/design/core/mod/choices.md) |
| Finding | The finding for the screen, and its row in the [findings index](../../docs/findings/README.md) |
