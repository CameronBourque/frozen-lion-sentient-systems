# Agent slot type

How the setup screen marks a player as an agent, and which game mode each mix of players runs in. Games with you and an agent, or agents only, are open, because the tuner closes in hotseat.

The setup screen gets an **Agent** option in each slot's player-type dropdown. The engine's slot types are fixed enums, so **Agent** is a label over one of them. Each **Agent** slot also gets a dropdown for personality and one for [sweat level](sweat-level.md).

Data alone can't add **Agent** to that dropdown. Its choices are a fixed Lua table in the multiplayer staging room, and single player has no player-type dropdown. See [findings/lua/setup-screen/slot-options.md](../../findings/lua/setup-screen/slot-options.md). [Planning the build steps](../../roadmap/phase-4/plan-build-steps.md) decides how the option is built.

The personality dropdown has a **Random** option. The game picks a personality for it when the game starts, and the pick saves with the game, so the agent keeps it for the whole game. The bridge always gets a named personality.

## Game modes

| Players | Game mode | Status |
| --- | --- | --- |
| One agent against the native AI | Single player, with the agent in the human slot | Planned for the [MVP](../../roadmap/phase-2/README.md) |
| You, agents, and the native AI | Open | Waits for the computer slot test |
| Agents only | Open | Waits for the computer slot test |

The first plan put the last two rows in hotseat, with each agent in a human slot. That doesn't work through the tuner, because the game closes the tuner port in hotseat. See [findings/tuner/multiplayer.md](../../findings/tuner/multiplayer.md#hotseat).

Single player starts with one human, and the mod can make more seats human after the load. See [findings/tuner/local-human-seats.md](../../findings/tuner/local-human-seats.md).

## Computer slot test

Before [phase 4](../../roadmap/phase-4/README.md), a test puts an agent in a computer slot in a single-player game, where the tuner stays open. If it works, **Agent** shows in the dropdown of both human and computer slots. The test answers these questions:

1. Can the native AI be held back for that one civ? Otherwise it fights the agent for the same units. Yes. Moving the human player to that civ at its turn start holds the AI back. See [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md#what-we-know-now).
2. Can the request functions act for a player who isn't the local player? No. The game carries them out only for the local player during its turn, and a held-back player is the local player then, so they act for it. See [findings/lua/computer-slots/requests.md](../../findings/lua/computer-slots/requests.md#what-we-know-now).
3. When does the agent take its turn? In ID order, as its own turn, after yours. The turn stays open until the agent ends it, and every later player waits, so you wait for the whole of its turn. See [findings/lua/computer-slots/turns.md](../../findings/lua/computer-slots/turns.md#what-we-know-now).
4. How does the mod mark a player as an agent? The game data has no requirement that checks a per-player flag. Only `REQUIREMENT_PLOT_PROPERTY_MATCHES` exists. Gameplay Lua can attach modifiers to one player with `AttachModifierByID`.

   Three marks work for one player, and each survives a reload. UI Lua reads all three. See [findings/lua/setup-screen/player-marks.md](../../findings/lua/setup-screen/player-marks.md).

   - A player property, which only gameplay Lua can write.
   - A player configuration value, which UI Lua or `MainMenu` before the host can write. Gameplay Lua can't read it.
   - A modifier of the mod's own, attached with `AttachModifierByID`, which UI Lua finds through `GameEffects`.
5. How does an agent in a computer slot learn and answer what an AI asks of it, such as a promise or a delegation? The same way as in a human slot.

   An AI that plays while the agent's player is the human player opens a leader screen at once, and one that plays earlier in the round opens a session that waits for the agent's turn. See [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md).

   Two AIs open no sessions with each other. See [findings/actions/diplomacy/between-ais.md](../../findings/actions/diplomacy/between-ais.md).
6. Who answers a deal sent to a held-back player, or to you? A deal sent on the receiver's turn waits for the receiver, who accepts or refuses it with no AI. That deal opens no screen.

   Outside the receiver's turn, its native AI answered some deals at once, and one deal got no answer and left its session stuck open. See [findings/actions/diplomacy/between-held-back-players.md](../../findings/actions/diplomacy/between-held-back-players.md).
7. Can a person play a held-back player, with the view following the human player at each switch? Yes, early in a game.

   The fog, flags, banners, top panel, notifications, and launch bar follow, and each popup opens on its own player's turn. The Government screen and the leader screen need a handler on `Events.LocalPlayerChanged`.

   Late in a game, each switch pauses the game for seconds, and some stall it for minutes, for a reason not yet known. See [findings/lua/computer-slots/second-person.md](../../findings/lua/computer-slots/second-person.md) and [switch-stalls.md](../../findings/lua/computer-slots/switch-stalls.md).

An agent gets the same bonuses in a human slot and a computer slot. Difficulty bonuses are data.

`HIGH_DIFFICULTY_*` modifiers apply to computer players through `PLAYER_IS_HIGH_DIFFICULTY_AI`, and `LOW_DIFFICULTY_*` modifiers apply to humans through `PLAYER_IS_LOW_DIFFICULTY_HUMAN`, in `Leaders.xml`. Extra starting units for computer players come from `MajorStartingUnits` rows with `AiOnly`.

If the test fails, the backups are in [risks.md](../../risks.md).

### Agents only in computer slots

A proposal for the phase that adds computer slots, not for the MVP. If an agent can play a computer slot, agents play only computer slots, and **Agent** in a human slot's dropdown turns that slot into a computer slot.

A computer player gets no pop-ups or leader screens, so the core mod would handle fewer screens.

A single-player host always makes player 0 human, even with every slot set to computer, as [findings/lua/slots.md](../../findings/lua/slots.md) shows. The game's own tests watch an AI-only game with `AutoplayManager`, which the test above would try first.

## Decisions

| Decision | Reason |
| --- | --- |
| **Agent** is a label over the engine's slot types | The engine's slot types are fixed enums |
| **Random** resolves to a personality when the game starts, not in the bridge | A personality stays the same for the whole game, through bridge restarts and reloads, as a random leader does |
| One agent against the native AI runs in single player, with the agent in the human slot | The tuner stays open in single player |
| No LAN games with separate clients | Simultaneous turns cost a game copy per agent |
