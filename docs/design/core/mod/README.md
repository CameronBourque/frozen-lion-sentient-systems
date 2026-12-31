# Core mod

The core mod is core's in-game Lua. It signals turns, builds each player's view of the game, runs actions through the game's own request functions, and answers Civilopedia lookups. [findings/lua/contexts.md](../../../findings/lua/contexts.md) tracks which Lua state each part runs in.

| File | Covers |
| --- | --- |
| [lines/](lines/README.md) | The lines the core mod prints for the bridge: turns, sessions, the resync, loads, the exit, the end of the game, actions, saves, errors, and the version report |
| [json.md](json.md) | The JSON encoder and the stash |
| [state.md](state.md) | The state serializer and `SentientSystems_GetState` |
| [choices.md](choices.md) | The choices and the placement tiles |
| [trees.md](trees.md) | The tech, civic, and governor trees |
| [game.md](game.md) | The current turn, the player that an MCP client acts for, a player's name, and the checkpoint ID, from `SentientSystems_GetGame` |
| [actions/](actions/README.md) | The action API |
| [civilopedia.md](civilopedia.md) | The Civilopedia lookup: its index, search, and pages |

## Gameplay script

`Scripts/SentientSystemsCore_Gameplay.lua` is the core mod's only script in a gameplay state. The rest runs in the UI state, which has the game's request functions.

On each load, the script makes the table that core [shares with the agent players mod](../../architecture/agent-players.md#player-list). It adds:

- **`isVisible` and `isRevealed`.** They take a player ID and a tile, as a plot index or as `x` and `y`.
- **`isAtWar` and `declareWar`.** They take two player IDs, and `declareWar` also takes a value of `WarTypes`. The [war action](actions/deals.md#declare-war) calls them.
- **`getCheckpoint` and `setCheckpoint`.** They read and write the [checkpoint ID](game.md#checkpoint-id) of the game's next save.
- **`getSnapshot` and `setSnapshot`.** They read and write the [ID of the last memory snapshot](game.md#checkpoint-id).

The UI state [keeps an agent's old tiles](../../../findings/tuner/agent-reads.md#visibility) while you're the local player. The gameplay state has the right ones.

Only a gameplay state [can declare a chosen kind of war](../../../findings/actions/diplomacy/kinds-of-war.md#the-call). It also sees a new war at once, and the UI state sees it later.

A UI state [can't write a property of the game](../../../findings/game-api.md#game-properties-for-checkpoint-ids), which is where a save keeps the checkpoint ID.

## Popups

An agent player can't see the screen, so the core mod closes each popup that waits for a click when it opens for an agent player. The popups of a person who isn't an agent player stay open, as yours do in single player while no agent plays your seat.

When the bridge sets the [seat claim](../../architecture/agent-players.md#seat-claim), the core mod closes the goodbyes and popups that are already open for you.

`SENTIENTSYSTEMS_POPUPS` in `SentientSystemsCore_Popups.lua` lists each popup by its context's name, with how it closes.

`SentientSystemsCore_UI.lua` closes each one that is open when a batch of game events ends, when a load ends, and on `Events.UIIdle`, when the historic moment popup shows a moment it held back.

A popup that holds nothing, such as the hero, Secret Society, or spy mission popup, closes by dequeuing it, with its closed signal if it has one. A screen such as the great work popup shows by unhiding its context, so the core mod hides it instead.

A popup whose own close does more names a LuaEvent that runs that close, such as the congress voting screen's, or the button that runs it, for `DoLeftClick`. The leader screen closes only while no diplomacy session is open, when it shows only the overview, as after a peace.

The wonder built, natural wonder, natural disaster, project built, and rock band movie popups hold the engine's event queue, so requests and the AI turns wait until they close.

The core mod presses each one's own `Close` button. It shows the popup's next queued one, or sends the closed signal and unlocks.

A meteor shower or a comet strike lets its animation drive its popup. The popup opens on `RandomEventStarted` and locks again on `RandomEventOccurred` only while it is still open, so a close at the end of the first batch leaves no second lock. See [findings/actions/popups.md](../../../findings/actions/popups.md#natural-disaster-popup).

The natural wonder's fly-around starts after the batch ends, and keeps the camera until it stops. So the core mod stops the camera again on the next `Events.GameCoreEventPlaybackComplete` after that popup closes. See [findings/actions/popups.md](../../../findings/actions/popups.md#natural-wonder-popup).

The unit captured message comes through the shared `InGamePopup` dialog, which also asks the player to confirm strikes and cities. So the core mod closes it only when the last raise from `LuaEvents.OnRaisePopupInGame` was `UnitCaptured`.

It presses the dialog's own button, found through `GetChildren()`. It notes each raise for a person too, so a claim can close a dialog that is already open.

Where the game has a switch that keeps a popup from opening, the core mod uses it instead.

When a load ends or the seat claim is set, `SentientSystemsCore_UI.lua` fires the tutorial's `LuaEvents.TutorialUIRoot_DisableTechAndCivicPopups()` for an agent player, which turns off the tech, civic, and boost popups. See [findings/actions/plain-popups.md](../../../findings/actions/plain-popups.md#tech-civic-and-boost-popups).

When the claim is cleared, it turns them on again. With no claim to clear it leaves them alone, because the tutorial uses the same switch.

## Game text

`SentientSystemsCore_Text.lua` cleans the game's text before any section holds it. It drops the color and size tags and turns `[NEWLINE]` into a new line.

Each font icon is named, dropped, or turned into a dash:

- **List markers.** A bullet or bolt icon at the start of a line becomes a dash in cleaned text. Tooltip lines, which are read one at a time, drop it.
- **Decorations.** A checkmark only decorates the screen's own text, so it goes.
- **Icons beside their name.** An icon with its own name next to it, after an amount if one starts the text, goes. So "+2 [ICON_Gold] Gold" reads "+2 Gold", not "+2 Gold Gold". A name counts in either order, in either case, and in the plural.
- **Other icons.** Any other icon becomes its name, split at its capitals and at each `_`, without a size such as Large. A name in the game's capitals is spelled as the font's own icons spell it.

A name's words include its group, such as resource or district. An icon the game words differently, such as the religion icon beside "Religious", has its aliases listed in the file.

`SentientSystems_GetFailureReasons` passes the game's failure reasons through `Locale.Lookup`, as the production panel does. Each check's results name the list differently for a city command, a unit command, and an operation.

## JSON shapes

The zod schemas in `packages/core/bridge/src/` are the only home of the JSON shapes. A field whose name doesn't say what it means gets a `.describe()` note.

`z.toJSONSchema()` carries the `.describe()` notes, so the tools could give them to the model through output schemas. The [MCP server](../mcp-server/tools.md#decisions) leaves them out for now, because output schemas add tokens to every request.

## Decisions

| Decision | Reason |
| --- | --- |
| The core mod has a gameplay script, only for what a UI state can't do | A UI state has stale tiles for an agent beside you, and it can't write the checkpoint ID into the save. Everything else stays in one state, where the bridge calls it |
| Nothing replaces the gameplay script when it's missing | It ships with the mod, so a missing one means a broken install. A fallback to the UI state's tiles would give an agent a wrong state with no error |
| Each mod file name starts with the mod's prefix, such as `SentientSystemsCore_` | `include` finds a file by name among every enabled mod's imported files, so a generic name can load another mod's file |
| The zod schemas are the only home of the JSON shapes, and no reference is generated from them | The shapes were once in up to five places, and a copy that drifted misled the next reader. Each schema file is 13 to 85 lines, so an agent reads the one it needs. A generated file would be large |
| Game text goes through the helpers in `SentientSystemsCore_Text.lua` | The game's text carries font icons and color tags that tell an agent nothing. The helpers name or drop each icon, drop the color tags, and turn `[NEWLINE]` into a new line, so every section reads the same |
| A helper that several scripts share lives in the smallest file that every caller loads: `SentientSystemsCore_Math.lua` for rounding, and `SentientSystemsCore_Lookups.lua` for lookups by ID, yield names, and plot positions | A fix lands in one place, and a script loads no code it doesn't use |
| A helper that only one feature's scripts share stays in that feature's file, such as `ChoicesPurchases.lua`, and the others include it | `SentientSystemsCore_Common.lua` keeps only what every script needs to run: tagged printing, error catching, and the checked include |
| A Lua function takes a tile position as separate `x` and `y` arguments, and `SentientSystems_GetPosition` builds the position table that the JSON holds | The game's own calls, such as `Map.GetPlot(x, y)`, take separate numbers, and so do the FireTuner call strings that the bridge sends |
| The core mod closes a popup through its own `Close`, and doesn't replace its file | Other mods replace the game's UI files, so a replaced file would clash. `Close` is local to its context, so the core mod presses its button or fires its LuaEvent. A copy of its steps missed the popup's lock |
| Each local function name in the core mod has one definition | Two functions with one name and different bodies sent a reader to the wrong file. A name that says what the function returns, such as `GetHeldPromotions`, can't be mistaken for another |
