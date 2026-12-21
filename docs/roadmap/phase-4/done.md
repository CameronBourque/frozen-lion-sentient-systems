# Phase 4: done steps

The steps of [phase 4](README.md) that are done, each with the pull request it merged in, what it delivered, and where its results live. The step table's `#` column sets their order.

## Agent in a computer slot

Pull request: docs: test an agent in a computer slot.

It found one way to hold back the native AI for a computer player in a single-player game: a `GameEvents.PlayerTurnStarted` handler that moves the human player to that player at its turn start, and back to player 0 at player 0's turn start.

- **Held back.** Over two turns, each held-back player waited with full moves as the human player, and the computer players without the handler kept playing. It held back one player in a game with two civs, and two players in a game with 18 civs and 18 city-states.
- **Reload.** A load drops the handler, and the native AI plays those players again. The handler, added again after the load, held them back.
- **What failed.** The slot status changed from the UI state, autoplay, and `UnitManager.FinishMoves` at the turn start. No AI object has a call that turns the AI off.
- **Open.** Some units moved one tile after a held-back turn ended, and a save made during a held-back turn isn't tested.

Where the results live:

- The way, the failed candidates, and the open questions are in [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md).
- The answer to question 1 of the computer slot test is in [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test).

## Requests for another player

Pull request: docs: test requests for another player.

It found that the core mod's requests act for a held-back player only during its turn, while it is the local player. No action uses the local player, because each takes the player ID, but the game carries out a request only for the local player during its turn.

- **During its turn.** Moving a unit, production, buying, research, civics, policies, and the end turn each acted for the held-back player, as they did for player 0.
- **Outside its turn.** The move and the purchase failed. Production, research, and civics returned `ok` and were dropped. The end turn ended player 0's turn instead.
- **Plan.** One guard in `SentientSystems_RunAction` refuses an action for a player who isn't playing, in [actions for the playing player](actions-for-playing-player.md). The other local player assumptions go to the steps that own that code.
- **Open.** A policy change outside the held-back turn isn't tested, because the native AI filled the slots first.

Where the results live:

- The results and the list of what assumes the local player are in [findings/lua/computer-slots/requests.md](../../findings/lua/computer-slots/requests.md).
- The answer to question 2 of the computer slot test is in [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test).

## Computer slot turns

Pull request: docs: test when a computer slot agent plays.

It found that a held-back player's turn comes in ID order, as its own turn, and stays open until its end turn, with every later player waiting.

- **Turn start.** The hold-back handler makes the player human inside `GameEvents.PlayerTurnStarted`, and `Events.PlayerTurnActivated` fires about 0.1 s later with it as the local player, so `AGENT_TURN` prints for it.
- **Waiting.** Its turn stayed open for 20 s on three turns and for 300 s on one. The rest of the round followed within 0.4 s of its end turn. Nothing else ended it.
- **You.** Player 0 can't act during a held-back turn. A move for player 0 was refused, and worked on player 0's own turn. So you wait for the whole of an agent's turn.
- **Events.** `Events.LocalPlayerTurnBegin` and `GameEvents.PlayerTurnEnded` didn't fire. The local player stays the held-back player until player 0's turn starts.

Where the results live:

- The timings, the long hold, and the check on player 0 are in [findings/lua/computer-slots/turns.md](../../findings/lua/computer-slots/turns.md).
- The answer to question 3 of the computer slot test is in [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test).
- What the turn signal needs for a computer slot is in [design/agents/turn-loop/turn-signal.md](../../design/agents/turn-loop/turn-signal.md).

## Computer slot diplomacy

Pull request: docs: test diplomacy with a computer slot.

It found that two AIs settle their diplomacy with no session, and that an AI asks a held-back player the same way it asks a human player.

- **Between two AIs.** No statement went between two AIs, and 656 polls found no session open between them. They still enacted deals and declared friendship, which the UI state sees only through events such as `Events.DiplomacyDealEnacted`.
- **Requests while the held-back player is the human player.** An AI that plays after it opens a leader screen at once, and the core mod prints `AGENT_SESSION` and answers it for that player.
- **Requests while it is a computer player.** An AI that plays before it opens a session that waits, with no statement, while the AI turns go on. The statement arrives when the held-back player's turn starts.
- **No native answer.** The native AI didn't answer any session for the held-back player.
- **Freeze.** One run froze the game at player 0's turn start, after three held-back turns. Each switch of the human player throws a `UnitFlagManager.lua` error.

Where the results live:

- The sessions and agreements between two AIs are in [findings/actions/diplomacy/between-ais.md](../../findings/actions/diplomacy/between-ais.md).
- How a request reaches a held-back player, and the sessions that ended with no statement, are in [findings/actions/diplomacy/computer-slot-requests.md](../../findings/actions/diplomacy/computer-slot-requests.md).
- The freeze and the flag errors are in [findings/lua/computer-slots/hold-back.md](../../findings/lua/computer-slots/hold-back.md).
- The answer to question 5 of the computer slot test is in [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test), and the diplomacy section's decision is in [design/core/mod/state.md](../../design/core/mod/state.md).
- The diplomacy findings moved into [findings/actions/diplomacy/](../../findings/actions/diplomacy/README.md).

## Setup screen game mode

Pull request: docs: test a game mode on the setup screen.

It found that a mod adds a game parameter and a game mode to the setup screen with front-end data alone, and that in-game Lua reads the choice after a reload.

- **On the screen.** A test mod's `UpdateDatabase` action added a game parameter to the game options list and a game mode to the **Game Modes** section, with no Lua.
- **In game.** `GameConfiguration.GetValue` read the ticked mode as `true` and the untouched parameter as `false` on turn 1. Both read the same after a save, a cleared configuration, and a load.
- **Mode icon.** The mode's icon is named `ICON_` and its `ParameterId`, in any case. The icon row needs an atlas of the mod's own, because an atlas from the Barbarian Clans mode loads later.
- **Restart.** A change to front-end data loads only after a restart.

Where the results live:

- The method and results are in [findings/lua/setup-screen/game-mode.md](../../findings/lua/setup-screen/game-mode.md).

## Agent option test

Pull request: docs: test an Agent option on the setup screen.

It found three ways to mark one player as an agent that the UI state reads after a reload, and that the setup screen can't offer an **Agent** choice with data alone.

- **Marks.** A player property that gameplay Lua writes, a player configuration value that UI Lua writes, and a modifier attached with `AttachModifierByID` each marked one player and survived a reload.
- **Set before the host.** A configuration value written in `MainMenu` after the setup and before the host read `true` in game for that player only, and after a reload.
- **Slot option.** A mod's player parameter reaches the setup logic, which writes its default for each slot, but **Advanced Setup** draws no control for it.
- **Player-type dropdown.** It is a fixed Lua table in the multiplayer staging room, and single player has none, so an **Agent** choice needs a replaced front-end screen.
- **Mod on.** A new mod can start turned off, and `Modding.EnableMod` and a restart turn it on.

Where the results live:

- The marks are in [findings/lua/setup-screen/player-marks.md](../../findings/lua/setup-screen/player-marks.md).
- The slot option and the dropdown are in [findings/lua/setup-screen/slot-options.md](../../findings/lua/setup-screen/slot-options.md).
- The answer to question 4 of the computer slot test, and the dropdown result, are in [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test).
- The setup screen findings moved into [findings/lua/setup-screen/](../../findings/lua/setup-screen/README.md).

## Front-end screen hook

Pull request: docs: test a front-end screen hook.

It found that a mod runs Lua in the front end by replacing a screen's Lua file, and that a main menu button from the mod opens a screen of its own.

- **Replaced screen.** A front-end `ImportFiles` action with the mod's own `MainMenu.lua` replaced the game's file, and ran in the `MainMenu` state on the first boot.
- **Own button.** An entry added to the main menu loaded a screen of the mod's own as a new context, and opened and closed it. The game's own entries still worked.
- **Restart.** New front-end files load only after a restart.
- **Conflict.** A Workshop mod replaces the same file, and which copy wins is not tested.

Where the results live:

- The results are in [findings/lua/front-end/mod-lua.md](../../findings/lua/front-end/mod-lua.md).
- The front-end findings moved into [findings/lua/front-end/](../../findings/lua/front-end/README.md).

## Game hosted by the bridge

Pull request: docs: test a game hosted by the bridge.

It found that the bridge can host a game from the main menu with marked agent slots, and that the marks survive a reload and rebuild the hold-back.

- **Marks.** `PlayerConfigurations[id]:SetValue` in `MainMenu`, after the preset's setup and before the host, marked two computer slots with no player parameter loaded.
- **Hold-back.** The IDs read from the marks in `SentientSystemsCore_UI` held back the native AI for those players. An unmarked computer player kept playing.
- **Reload.** The marks read the same after a reload. The hold-back handler was gone, and adding it again from the marks held the players back.

Where the results live:

- The results are in [findings/lua/slots.md](../../findings/lua/slots.md#what-we-know-now).
- The mark with no player parameter is in [findings/lua/setup-screen/player-marks.md](../../findings/lua/setup-screen/player-marks.md#what-we-know-now).
