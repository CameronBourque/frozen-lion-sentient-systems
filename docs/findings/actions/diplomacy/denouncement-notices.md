# Notices of a denouncement

Status: confirmed. A notification of the type `NOTIFICATION_DIPLO_FRIENDSHIP_EXPIRED`, sent from the UI state, took the mod's text, could be dismissed, and was still on the panel on your next turn.

Which of the game's notification types can tell you that an agent denounced you, as [the game doesn't](denouncements.md#the-call).

## Questions

1. Which icon does the type show? Only its row in the icon table was read, not the screen.

## What we know now

Confirmed on Windows in a single-player game with Gathering Storm, 2026-12-30.

- **Name the type by its hash.** `DB.MakeHash("NOTIFICATION_DECLARE_WAR")` worked. `NotificationTypes` has only some types under a short name, such as `DIPLOMACY_SESSION` and `USER_DEFINED_1`.
- **Two types last into your next turn.** They are the expired friendship and the expired alliance. Their rows in `Notifications.xml` set `ExpiresEndOfNextTurn`.
- **The other types depend on when they come.** One sent during your turn was gone when the next began. Of those sent just after you ended it, only the grievances one was still listed.
- **`GetList` also lists what you dismissed.** `IsDismissed()` tells them apart, and `GetNotificationEntry` in `NotificationPanel` finds only those on the panel. Checked that way in a hosted game, the expired friendship was on the panel on the next turn and gone the turn after.
- **A click does nothing special.** `NotificationPanel.lua` has no handler for the expired friendship, so the default one looks at the notification's place, and this one has none. A click [opened nothing](agent-notifications.md).
- **The game has the words.** `LOC_DIPLOMACY_DENOUNCE_NOTIFICATION_MESSAGE_INITIAL` is "You have been Denounced", and the same key with `SUMMARY` is "{name} has denounced your civilization."

## Method

1. In `SentientSystemsCore_UI`, send one notification of each type with `NotificationManager.SendNotification(0, hash, { Message = ..., Summary = ..., AlwaysUnique = true })`.
2. End the turn. As soon as your turn isn't active, send them again with another text.
3. On the next turn, list your notifications with `GetTypeName` and `CanUserDismiss`.

## Results

| Type | Sent during your turn | Sent after you ended it | You can dismiss it |
| --- | --- | --- | --- |
| `NOTIFICATION_DIPLO_FRIENDSHIP_EXPIRED` | Still listed | Still listed | Yes |
| `NOTIFICATION_DIPLO_ALLIANCE_EXPIRED` | Still listed | Still listed | Yes |
| `NOTIFICATION_GRIEVANCES_AGAINST_YOU` | Gone | Still listed | Yes |
| `NOTIFICATION_DECLARE_WAR` | Gone | Gone | Yes |
| `NOTIFICATION_DIPLOMACY_SESSION` | Gone | Gone | No |

Date checked: 2026-12-30.
