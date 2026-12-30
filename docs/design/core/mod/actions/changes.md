# Action changes

How an action's result carries the records the action changed, and how the core mod waits for the game to show them. Part of the [action API](README.md).

An ok result today means the game took the request, and the model reads `get_state` again to see the effect. With `changed`, the result shows the effect, so the turn keeps its one cached state, as [prompt.md](../../../agents/prompt.md#one-state-per-turn) says.

## Result

An action that worked returns a `watch` beside `ok`, as [Watches](#watches) says. Once the watch ends, `SentientSystems_GetChanged(token)` returns the records the action changed, the action's `changed`. The shape is `CHANGED` in `packages/core/bridge/src/actions/changes.ts`.

- **`units` and `cities`.** Each record has the shape of its row in the state's `units` or `cities` section. `SentientSystems_GetUnitState(unit)` and `SentientSystems_GetCityState(player, city)` build one record each.

  `SentientSystems_GetUnitStates` and `SentientSystems_GetCityStates` call them for every unit and city, so the two can't drift apart.
- **A record that is gone.** A unit the action removed, such as a settler that founds a city or a deleted unit, shows as `{ "id": <unitID>, "gone": true }`.
- **`blockers`.** Every action returns the blockers from `SentientSystems_GetBlockerState`, because most actions change them, such as a unit that no longer needs orders.
- **`shown`.** It is `false` when the time limit passed before the game showed the effect. The records are then the ones the game has at that moment.

A failed action returns `{ "ok": false, "reason": "<text>" }` as before, with no `changed`, because it fires no events and changes nothing. See [findings/actions/action-timing.md](../../../../findings/actions/action-timing.md#events).

## Watches

The game handles a request after the tuner command that sends it returns, so a read in the same command shows the old record. A watch waits for the game event that shows the effect.

1. An action that changes a record returns a `watch` spec in the table it can return second, as [Results](README.md#results) says.

   `SentientSystems_WatchUnit(playerID, unitID, event)` in `Scripts/Actions/SentientSystemsCore_ActionsWatches.lua` builds one for a unit, and `SentientSystems_WatchCity(playerID, cityID, event)` one for a city.

   The spec names the event that ends the wait, or none, and the IDs whose records go in `changed`.

   `SentientSystems_Watched(failure, watch)` in `Scripts/Actions/SentientSystemsCore_Actions.lua` returns the action's failure, or that table.
2. `SentientSystems_RunAction` opens a watch with the next token from a counter, keeps it in a table of open watches, and puts `watch = { token, event }` in the result in place of the spec.
3. The first time a watch waits for an event, `SentientSystems_OpenWatch` adds one handler to it. The handler does nothing unless a watch is open. It ends an open watch only when the event's player ID, and its unit or city ID, match the watch.

   The game fires the event only after the command that opened the watch returns, so the handler is always there in time. The open watches are a global, so a live reload keeps them, and the record of handlers is local, so a reload, which drops the script's handlers, adds them again.
4. When a watch ends, the handler prints `ACTION_DONE <token>`, as [lines/README.md](../lines/README.md#action-lines) says.
5. The bridge starts listening for the line before it sends the action, because the line can come before the result is read.

   It sees `watch` in the result and waits for the line with that token. Then it calls `SentientSystems_GetChanged(token)` through the stash. The call builds `changed`, closes the watch, and returns it.

A watch is open only from the action's call until the bridge reads `changed`. The game fires the same events on its own, such as `UnitAddedToMap` and `CityProductionChanged` when a city finishes a unit at the start of a turn.

With no watch open, or with other IDs, the handlers ignore them, so the bridge never sees them.

The request and the watch go in the same command, and the game handles the request only after that command returns. So the watch is always open before its event fires.

### Time limit

The bridge waits 3 seconds for the line. The slowest effect in the finding showed after 1.9 seconds. When the time passes, the bridge calls `SentientSystems_GetChanged(token)` anyway, and the result holds `shown = false`. It logs an `action_late` warning with the tool, the player, and the token.

If `SentientSystems_GetChanged` fails, such as after a load clears the open watches, the tool returns "The game took the request." as before, and the bridge logs an `action_changes_failed` warning with the same fields and the error.

### Watches with no event

A watch whose event isn't confirmed has no `event`, and no handler ends it. The bridge waits 300 ms, which covers every effect in the finding but the slow move, and then calls `SentientSystems_GetChanged(token)`. The result says `shown` is true, because nothing waited.

An action that worked without returning a watch gets one on its player, with no event, from `SentientSystems_RunAction`. Its changes hold only the blockers.

Every action's first argument is its player ID, so `RunAction` reads it there. `end_turn` opens no watch, and its tool returns "The game took the request." A held request opens none either.

### Watches by action

The events below fired for each action in the [event runs](../../../../findings/actions/action-timing.md#events). Each event's first argument is the player ID.

| Action | Ending event, and the ID it matches | Records in `changed` |
| --- | --- | --- |
| `move_unit` | `UnitMoveComplete`, the unit ID | The unit |
| `unit_action` with `sleep`, `fortify`, `alert`, `heal`, or `wake` | `UnitActivityChanged`, the unit ID | The unit |
| `unit_action` with `found_city` | `UnitRemovedFromMap`, the settler's ID. It fires after the new city's events | The settler, gone, and the player's city on the settler's tile |
| `unit_action` with any other order | No event, a fixed wait | The unit, or gone |
| `set_production` | `CityProductionQueueChanged`, the city ID. Setting the item and queuing it both fire it. Setting also fires `CityProductionChanged` | The city |
| `purchase` of a unit or a building | `CityMadePurchase`, the city ID | The city, and each unit of the player that `UnitAddedToMap` names while the watch is open. A purchase fires it before `CityMadePurchase` |
| `purchase_tile` and `city_attack` | No event, a fixed wait | The city |
| `set_research` | `ResearchQueueChanged`. Setting a tech and queuing it both fire it | The blockers |
| `set_civic` | `CivicQueueChanged`. Setting a civic and queuing it both fire it | The blockers |
| Every other action but `end_turn` | No event, a fixed wait | The blockers |

`UnitMoveComplete` fires where the unit stops, which may be short of the target. The unit's record shows its tile and its `destination`, so the model sees that the move goes on.

## Tool result

`registerAction` in `src/mcp/action.ts` returns `changed` as compact JSON, through `describeChanges` in `src/actions/changes.ts`, in place of "The game took the request.", with `shown` when it is `false`. A failure still returns its reason, marked `isError`.

A [held request](../../../architecture/held-requests.md) returns `HOLDS_REQUEST` instead, with no records. It says that nothing has changed yet, when the request goes out, and not to send it again. It also says that the next turn's events have the reason if the request fails by then.

## Open questions

- Which event ends a watch for an attack, a promotion, an upgrade, a builder job, and the other unit orders? Each order keeps the 300 ms wait until a running game shows its event.
- Why did one move take 1.9 seconds to show in the UI state, and did its event come late too?

## Decisions

| Decision | Reason |
| --- | --- |
| The core mod opens a watch for each action, and the bridge waits for the watch's line | Only the action knows the IDs to match, so the game's own events, such as at the start of a turn, never reach the bridge |
| Watches, not polling | Polling would wait out the time limit for an action that changes nothing visible, such as the same production again |
| One handler per watched event, added when a watch first waits for it, ends any open watch that matches | A handler that removes itself while the game runs the event's handlers isn't tested. Each event is named only by the action that waits for it, so no list of events can miss one |
| The watch's token comes from a counter in the core mod | No action's arguments change, and the bridge reads the token from the result |
| `changed` uses the state's shapes, built by the state's own single-record functions | The model reads one shape for a unit or a city, and the two can't drift apart |
| Every action returns the blockers | Most actions change the blockers, and the model needs them to end the turn |
| A late effect returns the records as they are, with `shown` set to `false` | The model still gets the records, and reads `get_state` later if it needs to. A failure would make it repeat an action the game took |
| A held request returns its own text, not the records | The records wouldn't have changed, and "The game took the request." would read as a peace offer that has gone out |
| Watches without a confirmed event wait 300 ms | Every effect in the finding but one showed within 266 ms. A guessed event that never fires would cost 3 seconds each time |
