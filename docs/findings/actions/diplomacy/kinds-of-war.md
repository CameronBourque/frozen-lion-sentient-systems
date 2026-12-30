# Kinds of war

Status: confirmed. In a running game with Gathering Storm, an agent beside you declared each kind of war on a major civ through core's gameplay script. Each war began at once, with no session and no switch to the agent, and held on the next turn.

The game call that declares a chosen kind of war, when the war begins, and what it costs. The calls that declare only a surprise war are in [war-and-peace.md](war-and-peace.md#declaring-war).

## Questions

1. Does the same call work on a city-state, with the grievances and the notification of the player operation?
2. Does it work in a local game, on the agent's turn?

## What we know now

Players 0, 1, and 2 were human, and you were player 0, with your turn active. Confirmed on Windows, 2026-12-30, except where a line says otherwise.

### The call

`Players[id]:GetDiplomacy():DeclareWarOn(other, WarTypes.<kind>, true)` declares the war. Only a gameplay state has it. The test shared it with `SentientSystemsCore_UI` through `ExposedMembers`, from the state of core's gameplay script.

- **The player operation takes no kind.** The game's DLL has no war parameter among those of `PlayerOperations`, and the game's Lua files pass only the two players. Confirmed in files.
- **The war begins at once.** The gameplay state read it in the same call. The UI state read it 22 to 281 ms later, in the same batch of events as `Events.DiplomacyDeclareWar`.
- **The agent can attack right after it.** `SentientSystems_UnitAction` refused player 2's attack on player 8, because it would start a war. The same attack went out 68 ms later, after the call, and did 10 damage.
- **It disturbs nothing of yours.** No session or leader screen opened, and your turn stayed active.
- **The wars hold.** Every war was still on at the start of turn 97, with every seat human.
- **Others join in.** City-states declared war on the agent, and so did player 9, the ally of a target.
- **You get the usual notifications.** `NOTIFICATION_DECLARE_WAR` and `NOTIFICATION_DECLARE_WAR_CITY_STATE` came for the wars. They left out the names of the agents, which had none in this save.

### The rules

- **The call checks no rules.** It began each war in the results that the game didn't allow.
- **It counts a war that is already on.** Player 2 was at war with player 9, and the call added 100 grievances for a formal war.
- **`IsDiplomaticActionValid` has an action for each kind.** The action is `DIPLOACTION_DECLARE_` and the name in `WarTypes`, such as `DIPLOACTION_DECLARE_WAR_OF_RETRIBUTION`.
- **It gives reasons for most refusals.** One was "Unable to Declare Reconquest War / You have not denounced this player." It gave none for an ideological war.
- **A denouncement from either side counts.** Player 7 had denounced you on turn 88, and the game allowed you a formal and a colonial war on turn 96. Player 2 had denounced players 9, 10, and 11, and could declare a formal war on each.
- **Two kinds need no denouncement.** `DenouncementTurnsRequired` is 0 for a protectorate war and a golden age war, and 5 for the others but a surprise war. Confirmed in files.

### Grievances

- **Each kind has its own.** The numbers in the results match `WarmongerPercent` in `DiplomaticActions`.
- **The game can forecast them.** In the UI state, `GetDiplomacy():ComputeDOWWarmongerPoints(other, WarTypes.<kind>)` gave the number that the target got, for each kind that it was called for.
- **Friends and allies of the target add more.** The log had 25 for "War Declared on Friend: Vietnam" and 50 for "War Declared on Ally: Brazil", each as an entry of its own.

## Method

1. Load a save with agents in human seats, as [human-seat-saves.md](../../tuner/human-seat-saves.md#method) says. The agents must have met their targets and be at peace with them.
2. In `SentientSystemsCore_Gameplay`, share the call:

	```lua
	ExposedMembers.WarTest = function(from, to, kind)
		Players[from]:GetDiplomacy():DeclareWarOn(to, kind, true)
	end
	```

3. In `SentientSystemsCore_UI`, read `IsDiplomaticActionValid` and `ComputeDOWWarmongerPoints` for each kind. Log `Events.DiplomacyDeclareWar`, and read `IsAtWarWith` at each `Events.GameCoreEventPublishComplete`.
4. With player 0 as the local player, call `ExposedMembers.WarTest` from that state for each kind. After 2 s, read `GetGrievancesAgainst`, `GetGrievanceLogEntries`, `FindOpenSessionID`, and player 0's notifications.
5. In `GameCore_Tuner`, create a crossbowman for the agent next to a unit of a player at peace with it. Attack with `SentientSystems_UnitAction`, declare the war, and attack again.
6. End the round with the chain in [tuner/human-seats.md](../../tuner/human-seats.md#method), and read the wars again.

## Results

The wars on turn 96, in the order they were declared. The grievances are those of the target for the war itself:

| Kind | From and to | Allowed by the game | War seen by the UI after | Grievances |
| --- | --- | --- | --- | --- |
| `FORMAL_WAR` | 2 to AI 10 | Yes | Not timed | 100 |
| `FORMAL_WAR` | 2 to AI 11 | Yes | 133 ms | 100 |
| `SURPRISE_WAR` | 2 to AI 7 | Yes | 55 ms | 150 |
| `GOLDEN_AGE_WAR` | 2 to AI 5 | No | 58 ms | 25 |
| `TERRITORIAL_WAR` | 1 to AI 4 | No | 59 ms | 75 |
| `HOLY_WAR` | 1 to AI 6 | No | 64 ms | 50 |
| `LIBERATION_WAR` | 1 to AI 11 | No | 145 ms | 0 |
| `FORMAL_WAR` | 1 to you | No | 281 ms | 100 |
| `FORMAL_WAR` | 1 to agent 2 | No | 30 ms | 100 |
| `FORMAL_WAR` | 2 to AI 8 | No | 22 ms | 100 |
| `COLONIAL_WAR` | 1 to AI 7 | No | 55 ms | 50 |
| `RECONQUEST_WAR` | 1 to AI 10 | No | 88 ms | 0 |
| `PROTECTORATE_WAR` | 1 to AI 8 | No | 23 ms | 0 |
| `WAR_OF_RETRIBUTION` | 2 to AI 6 | No | 42 ms | 50 |
| `IDEOLOGICAL_WAR` | 2 to AI 3 | No | 30 ms | 50 |

Date checked: game files and running game on Windows on 2026-12-30.
