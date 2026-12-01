# Action timing

Status: confirmed. Timed, with the game events each fires, for moves, unit orders, production, gold purchases, and techs in a running game with Gathering Storm, on turn 53 of a single-player game.

How long after an action request the game shows its effect, in the core mod's UI state and in `GameCore_Tuner`, and which game events fire in the UI state when it does.

The [action changes](../../roadmap/phase-2/action-changes.md) step reads the changed records after an action, so it needs these times. The other actions are in the [actions index](README.md).

## Questions

1. Why did one move take 1,867 ms to show in `SentientSystemsCore_UI` when the other four took under 200 ms? It was the first action of the session, and it didn't repeat. The event runs had no slow move, so whether its events were late too is unknown.
2. Do a move of several turns and a move that ends in combat fire the same events in the same time as the cases below?

## What we know now

- Each action call returned its result in 53 to 71 ms, before the effect showed in either state.
- `GameCore_Tuner` showed each effect it could read on the first read after the request, 129 to 233 ms after the request was sent.
- `SentientSystemsCore_UI` showed most effects on the first to third read, 95 to 266 ms after the request. One move showed after 1,867 ms. The UI state is the one the core mod reads its state in, so it's the one a `changed` record comes from.
- A read in the same tuner command as the request shows the old value, as [research.md](research.md) records for research.
- The two states read some values differently:
  - `GetMovesRemaining` returned fractions in `SentientSystemsCore_UI`, such as 3.5, and whole numbers in `GameCore_Tuner`, such as 3, for the same unit at the same time.
  - Counting `GetUnits():Members()` for the same player gave 4 more units in `GameCore_Tuner` than in `SentientSystemsCore_UI`.
  - `UnitManager.GetActivityType` and `city:GetBuildQueue():GetCurrentProductionTypeHash()` don't exist in `GameCore_Tuner`. `city:GetBuildQueue():CurrentlyBuilding()`, which returns the type name, doesn't exist in `SentientSystemsCore_UI`.
- A failed action changed nothing in either state over the 3 seconds after it.

### Events

The probe added a handler to each event below with `Events.<name>.Add` in `SentientSystemsCore_UI`. Each handler printed its arguments, and the bridge received the prints as untagged output lines.

- Each action that succeeded fired its events in `SentientSystemsCore_UI` before the next read there showed the change. The events reached the bridge 70 to 249 ms after the request, and the read that showed the change came 0 to 33 ms after them.
- A failed action fired no events.
- In the 1 second before each request, no event in the list fired.
- The first argument of each event was the player ID. The unit events carried the unit ID next, and the city events the city ID.
- The events each kind of action fired, in order:

	| Action | Events |
	| --- | --- |
	| `move_unit` | `UnitOperationAdded`, `UnitActivityChanged`, `UnitMoved` with the new tile, `UnitMovementPointsChanged`, and `UnitMoveComplete` with the new tile. More events followed, as the next list says |
	| `unit_action` with `wake` | `UnitActivityChanged` and `UnitCommandStarted` |
	| `unit_action` with `sleep` | `UnitOperationAdded`, `UnitActivityChanged`, `UnitOperationStarted`, `UnitActivityChanged` with the sleep activity, `UnitOperationDeactivated`, and `UnitOperationsCleared` |
	| `set_production` | `CityProductionChanged` and `CityProductionQueueChanged` |
	| `purchase` of a unit with gold | `TreasuryChanged` with the gold per turn and the new balance, then the new unit's events, as the next list says, and `CityMadePurchase` with the city ID and the city's tile |
	| `set_research` | `ResearchChanged` with the new tech's index, and `ResearchQueueChanged` |

- After a move's first events, more followed about 160 ms later:
  - When the unit reached the target: `UnitOperationDeactivated`, `UnitActivityChanged`, and `UnitOperationsCleared`.
  - When it stopped short: `UnitOperationSegmentComplete`.
- A gold purchase fired these events for the new unit, with its new ID: `UnitAddedToMap` and `UnitTeleported`, three `UnitMovementPointsChanged`, and one `UnitMovementPointsCleared`.
- A move to (45, 30) two tiles away stopped at (44, 29) with 2 moves left. `UnitMoved` and `UnitMoveComplete` both named (44, 29), not the target.
- Through the bridge's watches, `fortify`, and `wake` on a unit with a queued move, each ended its `UnitActivityChanged` watch, as `sleep` and a plain `wake` did. Each tool returned the unit's new record 180 to 200 ms after the call.
- `found_city` fired, about 180 ms after the call: `UnitActivityChanged` and `UnitOperationStarted` for the settler, `CityAddedToMap` and `CityInitialized` with the player ID, the new city's ID, and its tile, then `UnitRemovedFromMap` with the player ID and the settler's ID.

  With the fixed 300 ms wait, the tool returned the settler as gone and the new city's record 482 ms after the call.
- Through the bridge's city watches, `set_production` and a gold purchase of a builder and of a building each returned the city's record 176 to 232 ms after the call. The builder's purchase also returned the new builder.
- `set_production` with `queue` fired only `CityProductionQueueChanged`. A building purchase fired `TreasuryChanged`, `CityProductionChanged`, `CityProductionQueueChanged`, `BuildingAddedToMap`, and `CityMadePurchase`, in that order.
- `set_research` with `queue` fired only `ResearchQueueChanged`. `set_civic` fired `CivicChanged` and `CivicQueueChanged`, with or without `queue`.
- Through the bridge's watches, `set_research`, `set_civic`, and a `sleep` each returned the blockers after them. The `sleep` cleared the unit from the blockers' units. The research and the `sleep` came 178 to 183 ms after the call, and the civic, before it had an event, 467 ms after.
- `Events[name]` wasn't `nil` for any of the 26 names, so a lookup that isn't `nil` doesn't show that the game fires an event.
- These events never fired in the runs: `UnitMovementPointsRestored`, `UnitFortificationChanged`, `CityProductionUpdated`, `CityProductionCompleted`, and `ResearchYieldChanged`.

## Method

1. Load a game, then run the probe from `packages/core/bridge` once for each case. The probe sends the action through the bridge's own action functions, then reads the record in `SentientSystemsCore_UI` and in `GameCore_Tuner` every 25 ms for 3 seconds:

	```sh
	npx tsx scripts/action-timing.ts move <unitID> <x> <y>
	npx tsx scripts/action-timing.ts order <unitID> <action>
	npx tsx scripts/action-timing.ts production <cityID> <item>
	npx tsx scripts/action-timing.ts purchase <cityID> <item>
	npx tsx scripts/action-timing.ts tech <TECH_TYPE>
	```

2. Record, for each state, the time of the first read that differs from the read before the request.
3. Run the event probe the same way, with the same cases. It adds a handler to each event in its list in `SentientSystemsCore_UI`, waits 1 second, sends the action, and reads the record every 25 ms for 3 seconds. Then it removes the handlers:

	```sh
	npx tsx scripts/action-events.ts move <unitID> <x> <y>
	```

4. Record the time each event line and each changed read reached the bridge.

Both probes were deleted after the runs. The reads were the unit's position and moves left, the unit's activity, the city's current production, the player's gold and unit count, and `GetResearchingTech()`.

## Results

Each time is in ms after the request was sent. The first read after a request came at about 100 ms in `SentientSystemsCore_UI` and about 130 ms in `GameCore_Tuner`, so a time near those means the first read showed the change.

| Action | Runs | `SentientSystemsCore_UI` | `GameCore_Tuner` |
| --- | --- | --- | --- |
| `move_unit`, one tile | 5 | 99, 99, 183, 192, and 1,867 | 133 in each run |
| `unit_action` with `sleep`, `wake`, and `fortify` | 3 | 99, 99, and 100 | Can't read the activity |
| `set_production` | 2 | 103 and 132 | 175, read with `CurrentlyBuilding()` |
| `purchase` of a unit with gold | 3 | 201 and 266. The first run's read failed in both states | 133 and 151 |
| `set_research` | 4 | 95, 99, 100, and 201 | 129, 132, 133, and 233 |

Run on Windows on 2026-11-30.

The event runs, in ms after the request was sent. The first event and the read that showed the change are the times each reached the bridge.

| Action | Result returned | First event | Read showed the change |
| --- | --- | --- | --- |
| `move_unit`, one tile to the target | 58 | 95 | 95 |
| `move_unit` that stopped one tile short | 64 | 80 | 97 |
| `unit_action` with `wake` | 59 | 75 | 91 |
| `unit_action` with `sleep` | 60 | 75 | 91 |
| `set_production`, twice | 55 and 55 | 70 and 71 | 87 and 87 |
| `purchase` of a builder with gold | 57 | 249 | 271 |
| `set_research`, twice | 68 and 62 | 83 and 77 | 116 and 94 |

Two purchases failed their check, one for too many units of the same class on the city's tile and one for no trade route capacity, and fired no events. Run on Windows on 2026-11-30.

Date checked: running game on Windows on 2026-11-30.
