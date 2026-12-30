# Kinds of war

Status: confirmed. In a running game with Gathering Storm, an agent beside you declared each kind of war on a major civ through core's gameplay script, and a surprise war on city-states. Each war began at once, with no session and no switch to the agent. The wars on major civs held on the next turn.

The game call that declares a chosen kind of war, when the war begins, and what it costs. The calls that declare only a surprise war are in [war-and-peace.md](war-and-peace.md#declaring-war).

## Questions

1. Does the call work in a local game, on the agent's turn?

## What we know now

Players 0, 1, and 2 were human, and you were player 0, with your turn active. Confirmed on Windows, 2026-12-30, except where a line says otherwise.

### The call

`Players[id]:GetDiplomacy():DeclareWarOn(other, WarTypes.<kind>, true)` declares the war. Only a gameplay state has it. The test shared it with `SentientSystemsCore_UI` through `ExposedMembers`, from the state of core's gameplay script.

- **The player operation takes no kind.** The game's DLL has no war parameter among those of `PlayerOperations`, and the game's Lua files pass only the two players. Confirmed in files.
- **The war begins at once.** The gameplay state read it in the same call. The UI state read it 22 to 281 ms later, in the same batch of events as `Events.DiplomacyDeclareWar`.
- **The agent can attack right after it.** `SentientSystems_UnitAction` refused player 2's attack on player 8, because it would start a war. The same attack went out 68 ms later, after the call, and did 10 damage.
- **It disturbs nothing of yours.** No session or leader screen opened, and your turn stayed active.
- **The wars hold.** Every war was still on at the start of turn 97, with every seat human.
- **A second call right after the first needs the gameplay state's answer.** The UI state's `IsAtWarWith` was still false then, and `IsDiplomaticActionValid` refused the war with no reason. The gameplay state's `IsAtWarWith` was true.
- **Others join in.** City-states declared war on the agent, and so did player 9, the ally of a target.
- **You get the usual notifications.** `NOTIFICATION_DECLARE_WAR` and `NOTIFICATION_DECLARE_WAR_CITY_STATE` came for the wars. They left out the names of the agents, which had none in this save.

### The rules

- **The call checks no rules.** It began each war in the results that the game didn't allow.
- **It counts a war that is already on.** Player 2 was at war with player 9, and the call added 100 grievances for a formal war.
- **`IsDiplomaticActionValid` has an action for each kind.** The action is `DIPLOACTION_DECLARE_` and the name in `WarTypes`, such as `DIPLOACTION_DECLARE_WAR_OF_RETRIBUTION`.
- **Checking every kind is fast.** 110 checks, 11 kinds on 10 players, took 4 ms with the forecasts.
- **A denouncement from either side counts.** Player 7 had denounced you on turn 88, and the game allowed you a formal and a colonial war on turn 96. Player 2 had denounced players 9, 10, and 11, and could declare a formal war on each.
- **Only your own denouncement has a wait.** On turn 97, the reason for a formal war was "available in 5 turns" after a denouncement on turn 97, 4 after one on turn 96, and 1 after one on turn 93. The game allowed it 5 turns after.

  With a denouncement from the target, a formal war had no wait on the same turn. The same held when both had denounced each other.
- **Two kinds need no wait after the denouncement.** `DenouncementTurnsRequired` is 0 for a protectorate war and a golden age war, and 5 for the others but a surprise war. Without a denouncement, the game refused both of them too.

### Refusals with no reason

`IsDiplomaticActionValid` gives a reason such as "Unable to Declare Reconquest War / You have not denounced this player." It [stops at the first cause](war-check-order.md). For a player at peace, it returned false with no reason in these cases:

- **The civic is missing.** `InitiatorPrereqCivic` in `DiplomaticActions` names it. Players 1 and 2 lacked those of an ideological and a territorial war, and the game gave no reason for these two kinds only.
- **A deal waits between the two.** Player 6's deal waited for you, and the game refused a surprise war both ways, and your denouncement. All were allowed again once the deal was open, and after you refused it. `DealManager.HasPendingDeal` tells of it.
- **A modifier bans the war.** Canada can't declare a surprise war, and no one can declare one on Canada. In a game with Canada, `IsDiplomaticActionValid` gave no reason for either, or for Canada's war on a city-state. `CanDeclareWarOn` was still true for a city-state.

`HasPendingDeal` doesn't tell who has to answer. It was true from both sides for player 10's deal to you. The deal's `NOTIFICATION_DIPLOMACY_SESSION` is only in the list of the player who has to answer. Its `FromPlayer` is the sender, and its `StatementType` is `MAKE_DEAL`.

In a local game without our DLL, there is no notification, and [only the sender's side is true](local-game-deals.md).

The leader screen leaves out an option that is refused with no reason. See [the check](war-and-peace.md#declaring-war).

### Bans on a kind of war

Canada's bans are modifiers with general effects, which another mod's civ can use too:

- **A ban on declaring.** `EFFECT_ADJUST_BANNED_DIPLOMATIC_ACTIONS` stops its owner. Its arguments are `DiplomaticActionType` and `Banned`.
- **A ban against one civ.** `EFFECT_ADJUST_BANNED_DIPLOMATIC_ACTIONS_SPECIFIC_CIVILIZATION` stops its owner against the civ in `CivilizationType`. Canada's comes from `TRAIT_LEADER_MAJOR_CIV`, so every major civ has it.
- **The UI state can list the bans in force.** `GameEffects.GetModifiers()` has every modifier in the game, whatever added it. `GetModifierDefinition`, `GetModifierActive`, and `GetObjectsPlayerId(GetModifierOwner(id))` give its arguments, whether it is active, and its player.

  In a game without Canada, it found the ban against Canada for each of the 12 major civs, among 5,674 modifiers, in 12 ms.

### City-states

- **The call does what the player operation does.** With no suzerain, an AI suzerain, and you as the suzerain, both gave the same grievances and `NOTIFICATION_DECLARE_WAR_CITY_STATE`, with no session. The UI state saw the war 20 to 97 ms after the call, and 70 to 144 ms after the operation.
- **Only a surprise war is allowed.** `IsDiplomaticActionValid` refused every other kind on a city-state.
- **The kind doesn't change the cost.** A formal war forced on a city-state gave the same grievances as a surprise war.
- **The suzerain gets 100 grievances, and each other civ with envoys there gets 50.** `GRIEVANCES_SUZERAIN_CITY_STATE_DOW` and `GRIEVANCES_HAVE_ENVOYS_CITY_STATE_DOW` in `GlobalParameters` hold the numbers.
- **The attacker loses its envoys there.** The city-state can then get a new suzerain, and it joins that civ's wars at once. After player 2's war, Cahokia went to player 6 and declared war on player 1 too.

### Grievances

- **Each kind has its own.** The numbers in the results match `WarmongerPercent` in `DiplomaticActions`.
- **The game can forecast them.** In the UI state, `GetDiplomacy():ComputeDOWWarmongerPoints(other, WarTypes.<kind>)` gave the number that the target got, for each kind that it was called for.
- **The forecast is wrong for a city-state.** It was 150 for each one, with or without a suzerain, and the suzerain gets 100.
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
6. For the city-states, declare war on ones with no suzerain, an AI suzerain, and you as the suzerain, with the call and with `DIPLOMACY_DECLARE_WAR`. Read the envoys and the suzerain before and after.
7. For the refusals, read `IsDiplomaticActionValid` for each kind and pair of players, with `HasCivic` for its civic and `HasPendingDeal`. Open the deal from its notification with `Activate(true)`, refuse it, and read them again.
8. For a waiting deal, read `HasPendingDeal` from both sides, and print `GetValue` of each `NOTIFICATION_DIPLOMACY_SESSION` in `NotificationManager.GetList` of both players.
9. For the bans, list the modifiers in `SentientSystemsCore_UI` whose `EffectType` in `DynamicModifiers` is one of the two effects.
10. For Canada's bans, host a game with `LEADER_LAURIER` as player 1, and let everyone meet with `SetHasMet` in `GameCore_Tuner`. In a game without Canada, `AttachModifierByID("TRAIT_NO_SUPRISE_WAR_FOR_CANADA")` there gives a player its ban.
11. End the round with the chain in [tuner/human-seats.md](../../tuner/human-seats.md#method), and read the wars again.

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

The wars on city-states on turn 97. The grievances are those of the suzerain, or of the civ that became it:

| Call | From and to | Suzerain | War seen by the UI after | Grievances |
| --- | --- | --- | --- | --- |
| Operation | 2 to 13 | None, then AI 6 | 144 ms | 100 |
| Operation | 2 to 17 | None | 70 ms | None |
| `SURPRISE_WAR` | 1 to 30 | None, then AI 7 | 97 ms | 100 |
| Operation | 0 to 26 | AI 11 | 113 ms | 100 |
| `SURPRISE_WAR` | 1 to 12 | AI 5 | 32 ms | 100 |
| `SURPRISE_WAR` | 0 to 28 | AI 9 | 65 ms | 100 |
| `FORMAL_WAR` | 0 to 19 | AI 4 | 70 ms | 100 |
| Operation | 2 to 14 | You | 70 ms | 100 |
| `SURPRISE_WAR` | 2 to 23 | You | 20 ms | 100 |
| `FORMAL_WAR` | 2 to 25 | You | 21 ms | 100 |

Date checked: game files and running game on Windows on 2026-12-30.
