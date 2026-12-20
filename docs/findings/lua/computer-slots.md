# Computer slots

Status: open. The game files hold no call that turns the native AI off for one player. No way is tested in a running game yet.

Whether the native AI can be held back for one computer player, so an agent can play that civ in a single-player game where the tuner stays open. This is question 1 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test). Which slots are human after a host and after an autoplay is in [lua/slots.md](slots.md).

## Questions

1. Can the native AI be held back for one computer player, so that its units don't move and its cities don't change production over two turns, while the other computer players still play?
2. Does that way still hold the native AI back after a save, a quit to the main menu, and a load? If not, how is it applied again on load?

## What we know now

- **Autoplay acts on the whole game.** The game's Lua calls only four `AutoplayManager` functions: `SetActive`, `SetTurns`, `SetReturnAsPlayer`, and `SetObserveAsPlayer`. From game files, 2026-12-20.

  They appear only in `Automation_DailySmokeTest.lua`, `Automation_NarrationManager.lua`, and `Automation_StandardTests.lua`.

  None of the four takes the player to give to the AI. `SetReturnAsPlayer` and `SetObserveAsPlayer` take the player that the local client returns to and watches as. The 3-turn autoplay in [lua/slots.md](slots.md#what-we-know-now) gave every civ to the AI.
- **The AI objects in the game's Lua are reads.** The base game and DLC Lua call `GetDiplomaticAI():GetDiplomaticStateIndex`, `GetDiplomaticAI():GetDiplomaticScore`, and `GetCityAI():GetBuildRecommendations`. From game files, 2026-12-20.

  They also call `GetGrandStrategicAI()` with no method after it. No call in the game's Lua turns the AI off or on for a player.
- **AI data is keyed by leader, not by player.** `AiLists` rows key on `LeaderType` or `AgendaType` and set what the AI prefers. `TriggeredBehaviorTrees` rows key on `AIEvent`, with no player or leader column.

  So data reaches one civ only through its leader, and changes what its AI prefers, not whether it acts. From `Base/Assets/Gameplay/Data/Schema/01_GameplaySchema.sql`, 2026-12-20.

## Method

To list the candidates:

1. In a single-player game, from `GameCore_Tuner` and from `SentientSystemsCore_UI`, print each key of `getmetatable(obj).__index` for `Players[id]`, one of its units, one of its cities, and `Players[id]:GetGrandStrategicAI()`.
2. Note each function whose name holds `AI`, `Auto`, or `Automat`, and each setter on the player that the game's Lua never calls.

To test each candidate on one computer player:

1. On turn 1, print the plot of each of the player's units and the production of each of its cities.
2. Apply the candidate.
3. End the turn twice. Print the same values for that player and for one other computer player.
4. Check that the held-back player's values didn't change, and that the other player's values did.
5. Check that `Players[0]:IsHuman()` is still true and that the bridge still reaches the tuner.

Try these candidates, in this order:

1. Each AI or automation function that step 1 of the listing finds.
2. `AutoplayManager` with `SetReturnAsPlayer` and `SetObserveAsPlayer` set to the computer player's ID, with no turn limit.
3. The player's slot status set to `SS_TAKEN` in game with `PlayerConfigurations[id]:SetSlotStatus`.

To test a reload, save the game that worked, run `Events.ExitToMainMenu()`, and load the save. Repeat the two-turn check without applying the candidate again. If the native AI moves, apply it again on load and repeat the check.

## Results

No candidate is tested yet.

Date checked: the game files on 2026-12-20.
