# Game emergencies

Status: open. The `emergencies` key of `SentientSystems_GetChoices`, the emergency the player has to look at, matches the popup of an ongoing Betrayal Emergency in a running game with Gathering Storm.

It isn't confirmed for the blocker's own case, with **Join** and **Reject**: the emergency started through a World Congress Special Session and showed no blocker. The choice reads only while `ENDTURN_BLOCKING_EMERGENCY_NEEDS_ATTENTION` is up, so it was checked with its gate bypassed.

The calls the emergency choice uses, as the emergency popup shows them. The other choices are in the [choices index](README.md). See [design/core/mod/choices.md](../../design/core/mod/choices.md).

## Questions

1. When does `ENDTURN_BLOCKING_EMERGENCY_NEEDS_ATTENTION` come up, with **Join** and **Reject**?

   A Betrayal Emergency that passed in a Special Session began at once, with `HasBegun` true and only the popup's **OK**, and no blocker. Three attempts with a city-state captured or razed by another civilization started nothing.

   With Gathering Storm, `Expansion2_Congress.xml` makes each of Rise and Fall's emergencies a World Congress proposal, a `Discussions` row with its `EmergencyType`: military, city-state, religious, nuclear, and backstab. So the player votes on an emergency there, and it begins when it passes.

   The blocker is most likely Rise and Fall's own way to join, in a game without Gathering Storm. The emergency action waits for that ruleset in [phase 7](../../roadmap/phase-7/README.md). Confirmed in files on 2026-11-11.
2. Does a player who is the target see the same blocker and popup as a member? The popup has an **OK** button for the target's case in the files, with no **Join** or **Reject**.
3. Can a player's list hold an emergency against a target they haven't met? None did in the game checked, so `targetUnmet` has run only in the automated tests.

## What we know now

### Emergency popup

`DLC/Expansion2/UI/Additions/WorldCrisisPopup.lua` draws the emergency popup, with `WorldCrisisSupport.lua` building its data, as Expansion1's copies do.

`NotificationPanel_Expansion1.lua` opens it from the `EMERGENCY_NEEDS_ATTENTION` notification, which is the `ENDTURN_BLOCKING_EMERGENCY_NEEDS_ATTENTION` blocker, through `OnConsiderEmergency`. Confirmed in files.

- **Which emergency.** `Game.GetEmergencyManager():GetNextBlockingEmergency(playerID)` returns a table with `eTarget`, the target's player ID, and `eEmergencyType`, an index in `GameInfo.EmergencyAlliances`.

  `GetEmergencyInfoTable(playerID)` lists the player's emergencies, and `OnEmergencyAvailable`, lines 31 to 61, finds the one with that type and target. Confirmed in files. The manager is in the UI state only: GameCore has no emergency manager, so the tuner can't start or change one.
- **Entry.** Each entry has `EmergencyType`, `TargetID`, `TargetCityName`, `NameText`, a text key, `ShortDescriptionText`, `GoalDescription`, `TurnsLeft`, `HasBegun`, `bSuccess`, and `CompletedText`.

  It also has `MemberIDs`, `ScoresTables`, `MemberTiers`, and `GoalsTable` and `TargetGoalsTable`, each a list of `Name` and `Completed`. The rest are `ScoreSourcesTable`, `BuffsText`, `ExtraBuffs`, `MemberRewardsTextFirst`, `Top`, `Bottom`, and `Extra`, `TargetRewardsText`, and `ExtraRewards`.

  Confirmed in files.
- **Unmet players.** The popup's title names the target through `GetVisiblePlayerName`, which gives **Unmet Player** for one the local player hasn't met. A member they haven't met has the icon `ICON_LEADER_DEFAULT`.

  The target's own icon has no such check, so it shows the leader. The choice follows the title. `TargetCityName` shows for any target, and so does `ShortDescriptionText`, which names the target. The choice passes both on, as the popup shows them.

  A competition, such as the World Games, has a `TargetID` below 0, and the popup then shows the emergency's name and icon. Confirmed in files on 2026-12-30.
- **Buttons.** `ShowEmergency`, lines 70 to 165, shows **Join** and **Reject** when the emergency hasn't begun, `HasBegun` false, and **OK** otherwise.

  **Join** sends `PlayerOperations.ACCEPT_EMERGENCY` and **Reject** sends `REJECT_EMERGENCY`, each with `PARAM_OTHER_PLAYER` set to the target and `PARAM_EMERGENCY_TYPE` to the type's index. **OK** also sends `ACCEPT_EMERGENCY`, to mark it seen. Confirmed in files.
- **Text.** `ProcessEmergency_WorldCrisisPopup`, in `WorldCrisisSupport.lua`, lists the goals from `TargetGoalsTable` for the target and `GoalsTable` for anyone else. While turns are left, it lists how to score, for anyone but the target, and the buffs and extra buffs.

  It then lists the rewards: the members' first, top, bottom, and extra tiers, the extra rewards, and the target's, for a hostile emergency, `GameInfo.Emergencies_XP2[type].Hostile`.

  Confirmed in files.
- **Types.** `GameInfo.EmergencyAlliances` has Military, Settled City, Capture City-State, Religious, Nuclear, and Backstab, with Gathering Storm's World Congress ones.

  A military, city-state, religious, nuclear, or backstab emergency starts when a civilization captures an original capital or a city-state, converts a city, uses a nuke, or declares war. A member needs to meet its requirement set, such as envoys at the city-state. Confirmed in files.

## Method

1. Read the popup's files as above.
2. To try starting an emergency, from `GameCore_Tuner`, declare war with `Players[1]:GetDiplomacy():DeclareWarOn(35, WarTypes.FORMAL_WAR, true)`.

   Damage the city's center with `SetDamage(DefenseTypes.DISTRICT_GARRISON, 199)`, and give the player uranium with `GetResources():ChangeResourceAmount`. Spawn units with `UnitManager.InitUnit(1, "UNIT_GIANT_DEATH_ROBOT", x, y)`, then end turns.

   `Game_Emergencies.csv` in the game's logs lists each emergency that starts.

## Results

A single-player game with Gathering Storm, in `SentientSystemsCore_UI`:

- **Zulu captured Hong Kong, a city-state the player had 3 envoys at, in the Classical Era.** No emergency. `GetEmergencyInfoTable` was empty for every player and `Game_Emergencies.csv` held only its header.
- **The same after the first World Congress, which met on turn 401, with Zulu capturing Hong Kong.** No emergency, the same results.
- **Zulu razed Hunza, with 1 envoy of the player's at it.** No emergency, the same results.
- **`GetEmergencies()` of the World Congress.** 0.
- **Vietnam, allied to the player at level 2, declared war on the player, after the World Congress had met.** No emergency and no blocker on the next turn.

  The notification list had `NOTIFICATION_WORLD_CONGRESS_EMERGENCY_CAN_BE_CALLED`, "New Discussion Available for Proposal", "Due to recent world events, you now have new concerns to bring to the World Congress' attention in a Special Session.".

  `GetProposals()` and the table were empty, and the player had 142 Diplomatic Favor against `FAVOR_COST_FOR_EMERGENCY` of 30.
- **An alliance with Zulu from `SetHasAllied`, in `GameCore_Tuner`.** The UI read the alliance type 0, level 1, and 960 turns to the next level, so `GameCore_Tuner` can't set an alliance's level, which a betrayal emergency needs.
- **The Available Proposals tab of the World Congress, with no session yet, after the war.** `Game.GetWorldCongress():GetEmergencies(playerID)`, with the player's ID, returned `Proposals`, five categories each with `FavorCost` 30 and `ProposalsOfType`, and a `Stage`.

  Two held one proposal: `WC_EMERGENCY_BACKSTAB`, Betrayal Emergency, with `Target` 10, the betrayer, `EmergencyType`, `Name`, `Description`, `Disabled` false, and `ProposalBlockerType` -1, and `WC_EMERGENCY_REQUEST_AID`, Aid Request, with `Target` 0.

  `GetProposals(playerID)` had five empty categories. Without the player's ID both returned nothing. No blocker was up.
- **The Special Session on the turn after submitting the Betrayal Emergency, with the vote blocker up.** `ENDTURN_BLOCKING_WORLD_CONGRESS_SESSION`, `IsInSession` true.

  `GetProposals(playerID)` held the proposal on the floor, with `Name`, `Description`, `Sender` 0, `Target` 10, `TypeName` `WC_EMERGENCY_BACKSTAB`, `EmergencyType`, `VotingRestriction`, and empty `FavoredPlayerIDs` and `DisfavoredPlayerIDs`.

  `GetEmergencies(playerID)` held only a `Stage`, `GetResolutions()` was empty, and `GetVotesandFavorCost(playerID)` was a cost by vote count, 0 to 8, with `MaxVotes` 8. `GetEmergencyInfoTable` was still empty.
- **The Betrayal Emergency after it passed in the Special Session, turn 56.** `Game_Emergencies.csv` logged `56, EMERGENCY_BACKSTAB, STARTED, N/A, 10`.

  The popup read "Ongoing Competition", "Target: Bà Triệu", "Target City: Thăng Long", 39 turns remaining, the goal "Capture Thăng Long before the end of the Emergency.", how to score, the buffs, the 5 members, the rewards, and **OK**. No blocker was up.

  The entry in `GetEmergencyInfoTable(0)` had `EmergencyType` 5, `EMERGENCY_BACKSTAB`, `TargetID` 10, `TargetCityName` `LOC_CITY_HA_NOI`, a text key, `TurnsLeft` 39, `HasBegun` true, and `MemberIDs` 0, 1, 3, 4, and 7.

  It had the fields listed above, plus `DescriptionText`, `FlavorText`, `ShortGoalDescription`, `TentativeDescription`, and `TargetShortGoalDescription`.

  `#` of the table read 0, so it needs `ipairs`. The same emergency after it ended on turn 73, with `TurnsLeft` -2, `bSuccess` true, and its goals completed, read as `succeeded` true, and the popup read "Members Win!", with the members' scores.

  The Aid Request, a non-hostile emergency, started on the same turn, with ranked rewards: 2 Diplomatic Victory Points, 100 Favor, and 50 Favor.

  The choice's code, with its gate bypassed, built `type`, `name`, `description`, `goal`, `goals`, `hostile`, `members`, `options` `acknowledge`, `rewards`, `scoring`, `target`, `targetCity`, `turnsLeft`, and `buffs`, the same texts as the popup.

A game with 12 civs, where player 1 had met player 4 and player 2 hadn't:

- **A Military Emergency and an Aid Request against player 4.** Both began on turn 111, after the Special Session. `GetEmergencyInfoTable` listed them for player 1 and not for player 2, who couldn't vote on them and was no member of either.

  The Military Emergency's `ShortDescriptionText` was "Kupe has captured The Hague. We must resist their aggression.", with the target's name.
- **The World's Fair, a competition, on turn 112.** `TargetID` was -1. With its gate bypassed, player 2's choice had no `target` and no `targetUnmet`, and player 4 among the members as `unmet`.
- **The Aid Request for player 1.** With its gate bypassed, the choice had `target` 4 and every member's ID, all of them met.

Date checked: game files on 2026-10-28 and 2026-12-30. Running game on Windows on 2026-10-28 and 2026-12-30.
