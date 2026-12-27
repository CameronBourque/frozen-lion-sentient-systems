# Computer slot test

What an agent in a computer slot of a single-player game can do. Part of the [agent slot type](README.md).

An agent can play a computer slot of a single-player game, but [human seats were chosen](#decisions). The test answered these questions:

1. Can the native AI be held back for that one civ? Otherwise it fights the agent for the same units. Yes. Moving the human player to that civ at its turn start holds the AI back. See [findings/lua/computer-slots/hold-back.md](../../../findings/lua/computer-slots/hold-back.md#what-we-know-now).
2. Can the request functions act for a player who isn't the local player? No. The game carries them out only for the local player during its turn, and a held-back player is the local player then, so they act for it. See [findings/lua/computer-slots/requests.md](../../../findings/lua/computer-slots/requests.md#what-we-know-now).
3. When does the agent take its turn? In ID order, as its own turn, after yours. The turn stays open until the agent ends it, and every later player waits, so you wait for the whole of its turn. See [findings/lua/computer-slots/turns.md](../../../findings/lua/computer-slots/turns.md#what-we-know-now).
4. How does the mod mark a player as an agent? The game data has no requirement that checks a per-player flag. Only `REQUIREMENT_PLOT_PROPERTY_MATCHES` exists. Gameplay Lua can attach modifiers to one player with `AttachModifierByID`.

   Three marks work for one player, and each survives a reload. UI Lua reads all three. See [findings/lua/setup-screen/player-marks.md](../../../findings/lua/setup-screen/player-marks.md).

   - A player property, which only gameplay Lua can write.
   - A player configuration value, which UI Lua or `MainMenu` before the host can write. Gameplay Lua can't read it.
   - A modifier of the mod's own, attached with `AttachModifierByID`, which UI Lua finds through `GameEffects`.
5. How does an agent in a computer slot learn and answer what an AI asks of it, such as a promise or a delegation? The same way as in a human slot.

   An AI that plays while the agent's player is the human player opens a leader screen at once, and one that plays earlier in the round opens a session that waits for the agent's turn. See [findings/actions/diplomacy/computer-slot-requests.md](../../../findings/actions/diplomacy/computer-slot-requests.md).

   Two AIs open no sessions with each other. See [findings/actions/diplomacy/between-ais.md](../../../findings/actions/diplomacy/between-ais.md).
6. Who answers a deal sent to a held-back player, or to you? A deal sent on the receiver's turn waits for the receiver, who accepts or refuses it with no AI. That deal opens no screen.

   Outside the receiver's turn, its native AI answered some deals at once, and one deal got no answer and left its session stuck open. See [findings/actions/diplomacy/between-held-back-players.md](../../../findings/actions/diplomacy/between-held-back-players.md).
7. Can a person play a held-back player, with the view following the human player at each switch? Yes, early in a game.

   The fog, flags, banners, top panel, notifications, and launch bar follow, and each popup opens on its own player's turn. The Government screen and the leader screen need a handler on `Events.LocalPlayerChanged`.

   Late in a game, each switch pauses the game for seconds, and some stall it for minutes, for a reason not yet known. See [findings/lua/computer-slots/second-person.md](../../../findings/lua/computer-slots/second-person.md) and [switch-stalls.md](../../../findings/lua/computer-slots/switch-stalls.md).

An agent gets the same bonuses in a human slot and a computer slot. Difficulty bonuses are data.

`HIGH_DIFFICULTY_*` modifiers apply to computer players through `PLAYER_IS_HIGH_DIFFICULTY_AI`, and `LOW_DIFFICULTY_*` modifiers apply to humans through `PLAYER_IS_LOW_DIFFICULTY_HUMAN`, in `Leaders.xml`. Extra starting units for computer players come from `MajorStartingUnits` rows with `AiOnly`.

## Decisions

| Decision | Reason |
| --- | --- |
| Agents play human seats, not computer slots | Agents can play beside you, where a computer slot makes you wait for each agent. The native AI has to be held back at every turn of a computer slot, and it [answers some deals](../../../findings/actions/diplomacy/between-held-back-players.md) for the agent |
