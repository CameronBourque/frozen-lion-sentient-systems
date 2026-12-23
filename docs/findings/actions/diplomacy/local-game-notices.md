# Notices in a local game

Status: open. In a local game, the mod sent you the game's own diplomacy notification for an agent's offer. A click opened the leader screen, where you accepted and refused deals, after three patches to the game's screens.

How the mod can tell you of an agent's deal, peace offer, or war in a local game, where the game sends no notification of its own.

How a deal is written on the receiver's turn is in [local-game-deals.md](local-game-deals.md#a-deal-written-on-the-receivers-turn). The notifications of a hosted game are in [between-human-seats.md](between-human-seats.md).

## Questions

1. Do the patches work from files in a mod? They were set from the tuner, and a load removes them.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-23.

### The notification

- **Three states can send it.** `NotificationManager.SendNotification(0, type, data)` worked from `SentientSystemsCore_UI`, `InGame`, and `GameCore_Tuner`.
- **It carries text and a table.** `Message` and `Summary` can name the agent. A table under a key of the mod's own came back from `GetValue`, with the sender and the kind of offer.
- **`AlwaysUnique` keeps two offers apart.** Two notifications of one type were both listed, under one icon.
- **`DIPLOMACY_SESSION` has the diplomacy icon.** It is the type that a hosted game uses. The `USER_DEFINED_1` icon is an exclamation mark.
- **You can't dismiss a `DIPLOMACY_SESSION` notification.** `CanUserDismiss()` is false, even with that parameter set to true. The mod's `NotificationManager.Dismiss` wasn't tested on this type.
- **Both types last until your next turn begins.** They were still listed after your turn ended and while the AIs played. Both were gone when turn 97 began. `ExpiresEndOfTurn` is true for every `USER_DEFINED_` type in `Notifications.xml`.
- **An opened session removes the `DIPLOMACY_SESSION` ones.** Opening one offer dismissed the notification of the other offer too. Sending the unanswered offer again after `Events.DiplomacySessionClosed` worked.

### The click

- **`USER_DEFINED_` types tell the mod.** A click fires `LuaEvents.NotificationPanel_UserNotificationActivate(playerID, notificationID)`.
- **`DIPLOMACY_SESSION` doesn't.** The game handles its click, and nothing happened for the mod's own. Replacing `TryActivate` of its handler in `NotificationPanel` sent the click to the mod, and left the game's own notifications alone.
- **A war notification can open nothing.** Its clicks reached the mod, which ignored them. It stayed listed until another offer opened.

### The leader screen

- **`DealManager.ViewPendingDeal` returns false.** A written deal isn't pending.
- **A session from the agent opens no screen on your turn.** Its statement stayed at "Adding to pending" in `DiplomacyManager.csv`. `AddStatement` and an `ADJUSTED` deal didn't change that.
- **The game's own function opens it.** `OnDiplomacyStatement` in `DiplomacyActionView`, called with the session and a `MAKE_DEAL` statement, showed the leader and the written deal.
- **The deal screen takes an agent for an AI.** `Players[id]:IsHuman()` is false for the agents in the UI states. `PlayerConfigurations[id]:IsHuman()` is true. Two problems follow:
  - **Refuse Deal** sends a reply and waits for the AI's answer, which never comes. The screen stays open.
  - A gift has no **Accept Deal** button.
- **Reading the player's configuration fixes both.** With `IsHuman` replaced in `DiplomacyDealView`, a gift could be accepted, and a refusal closed the screen.
- **A peace offer shows as a deal.** **Make Peace** was on both sides, with both buttons.
- **Accepting peace ends the war.** On turn 105, with `CanMakePeaceWith` true, the war was over within 2.5 s and the screen closed.
- **A peace accepted too early does nothing.** `DiplomacyDeals.log` showed the deal enacted, and the war stayed on. `CanMakePeaceWith` was false.

## Method

1. Load the turn 96 save, set the seats, and clear the spies' escape routes, as [local-game-deals.md](local-game-deals.md#method) says. End your turn once, and answer player 9's warning. Until then, the warning waits with no screen.
2. In `NotificationPanel`, send the click on the mod's own notifications to the mod:

	```lua
	local handler = g_notificationHandlers[NotificationTypes.DIPLOMACY_SESSION]
	local real = handler.TryActivate
	handler.TryActivate = function(entry)
		local notification = GetActiveNotificationFromEntry(entry)
		if notification and notification:GetValue("SSOffer") then
			LuaEvents.NotificationPanel_UserNotificationActivate(notification:GetPlayerID(), notification:GetID())
		else
			real(entry)
		end
	end
	```

3. In `DiplomacyDealView`, replace `IsHuman` for each agent:

	```lua
	local agent = Players[1]
	local real = agent.IsHuman
	agent.IsHuman = function(self) return PlayerConfigurations[self:GetID()]:IsHuman() or real(self) end
	```

4. In `DiplomacyActionView`, open the screen on an event of the mod's own:

	```lua
	LuaEvents.SSOpenOffer.Add(function(from)
		OnDiplomacyStatement(from, 0, {
			SessionID = DiplomacyManager.FindOpenSessionID(0, from),
			FromPlayer = from, ToPlayer = 0, Initiator = from, FromPlayerMood = 0,
			StatementType = DB.MakeHash("MAKE_DEAL"), StatementSubType = DB.MakeHash("NONE"),
			ResponseType = DiplomacyResponseTypes.INITIAL, RespondingToDealAction = 0,
			DealAction = DealProposalAction.PROPOSED,
		})
	end)
	```

5. In `SentientSystemsCore_UI`, send the notification:

	```lua
	NotificationManager.SendNotification(0, NotificationTypes.DIPLOMACY_SESSION, {
		Message = "Poundmaker offers a deal", Summary = "31 gold for 1 favor. Click to answer.",
		AlwaysUnique = true, SSOffer = { From = 1, Kind = "DEAL", Amount = 31 },
	})
	```

6. On `NotificationPanel_UserNotificationActivate`, read `SSOffer`. Write the deal as [local-game-deals.md](local-game-deals.md#method) does, then call `LuaEvents.SSOpenOffer(from)`.
7. Click the notification. Accept one deal and refuse one, and read each player's gold.
8. For peace, declare war on player 1 with `SentientSystems_DeclareWar(0, 1)`. Open an offer with the peace item in [local-game-wars.md](local-game-wars.md#method), and read `IsAtWarWith` 2 s after the answer.

## Results

| Offer | Notification | Patches | Answer | Result |
| --- | --- | --- | --- | --- |
| Player 2, 32 gold for 1 favor | None, opened from the tuner | The opened screen | Accepted by hand | Your gold went from 13,477.1 to 13,509.1 |
| Player 1, 31 gold for 1 favor | `USER_DEFINED_1` | The opened screen | Refused by hand | The screen stayed open |
| Player 2, a gift of 33 gold | `DIPLOMACY_SESSION` | All | Refused from the tuner | Closed, and no gold moved |
| Player 2, a gift of 34 gold | `DIPLOMACY_SESSION` | All | Accepted by hand | Your gold went from 13,509.1 to 13,543.1 |
| Player 1, 31 gold for 1 favor | `DIPLOMACY_SESSION` | All | Refused by hand | Closed, and no gold moved |
| Player 1, peace on turn 96 | `DIPLOMACY_SESSION` | All | Refused by hand | Closed, and still at war |
| Player 2, a war | `DIPLOMACY_SESSION` | All | Clicked by hand | No screen opened |
| Player 1, peace on turn 97 | None, opened from the tuner | All | Accepted from the tuner | Still at war |
| Player 1, peace on turn 105 | None, opened from the tuner | All | Accepted from the tuner | At peace |

Date checked: running game on Windows on 2026-12-23.
