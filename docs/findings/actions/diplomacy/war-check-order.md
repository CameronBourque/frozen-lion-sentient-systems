# The order of the war checks

Status: confirmed. In a new game with Gathering Storm, `IsDiplomaticActionValid` gave at most one reason for a kind of war, from the first check that failed.

What the game checks before a war of each kind, and which reason it gives when more than one thing is missing. The kinds, and the refusals with no reason, are in [kinds-of-war.md](kinds-of-war.md).

## Questions

1. Does the game give a reason for each thing that is missing, or only for one?
2. What does each kind need?

## What we know now

Confirmed on Windows, 2026-12-30.

### The order

1. **The civic.** The game gives no reason for a missing one.
2. **A friendship or an alliance.**
3. **The denouncement**, then its wait.
4. **The special condition** of the kind.
5. **A recent peace.** It hides behind a wait for the denouncement and behind a condition.

So a missing civic hides everything after it, and a missing denouncement hides the condition. A surprise war has only checks 2 and 5, so its reasons are the ones that stop any war.

The place of a deal that waits and of a ban wasn't tested. Neither gives a reason.

### What each kind needs

The columns are in `DiplomaticActions`, and the last three conditions in `DiplomaticActions_XP1`. `LOC_CASUS_BELLI_<kind>_DESCRIPTION` has the text of each condition. The Results list them.

## Method

1. Host a new game, and let the players meet with `SetHasMet` in `GameCore_Tuner`.
2. In `SentientSystemsCore_UI`, print the `FailureReasons` of `IsDiplomaticActionValid` for each kind.
3. Read them again after each change: `SetCivic` for the civics, a [denouncement](denouncements.md#the-call), and `SetHasDeclaredFriendship` on both sides.
4. For a recent peace, make peace after a war, and read them with and without a denouncement.
5. For the conditions, print the rows with `DB.Query`.

## Results

| Kind | Civic | Wait | Condition | Column |
| --- | --- | --- | --- | --- |
| `SURPRISE_WAR` | None | No denouncement | None | None |
| `FORMAL_WAR` | None | 5 turns | None | None |
| `HOLY_WAR` | Diplomatic Service | 5 turns | The target converted one of your cities | `RequiresConvertedCity` |
| `LIBERATION_WAR` | Diplomatic Service | 5 turns | The target captured a city of a friend or an ally | `RequiresOccupiedFriendlyCity` |
| `RECONQUEST_WAR` | Defensive Tactics | 5 turns | The target captured one of your cities | `RequiresOccupiedCity` |
| `PROTECTORATE_WAR` | Defensive Tactics | 0 turns | The target declared war on your allied city-state | `RequiresWarOnAlliedCityState` |
| `COLONIAL_WAR` | Nationalism | 5 turns | The target is two technology eras behind you | `RequiresLeadXEras` |
| `TERRITORIAL_WAR` | Mobilization | 5 turns | Two cities of each side are within 10 tiles | `RequiresAdjacentEmpires` |
| `WAR_OF_RETRIBUTION` | Early Empire | 5 turns | The target broke a promise to you in the last 30 turns | `RequiresBrokenPromise` |
| `IDEOLOGICAL_WAR` | Ideology | 5 turns | The target has a different Tier 3 government | `RequiresDifferentLateGovernment` |
| `GOLDEN_AGE_WAR` | None | 0 turns | You are in a golden age with the dedication To Arms! | `RequiresGoldenAgeCommemorationType` |

Date checked: game files and running game on Windows on 2026-12-30.
