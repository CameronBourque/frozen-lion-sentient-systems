# Game settings in the lobby

Choose the game settings, the leaders, and each AI's difficulty in the lobby, and make it look like the game's own multiplayer setup screens. Part of [phase 4](README.md).

The lobby includes the game's shared setup scripts, `PlayerSetupLogic.lua` and `GameSetupLogic.lua`. They build a control for each row in the setup database, so the settings that other mods add there show too. The calls are in [game-setup.md](../../findings/lua/front-end/game-setup.md#what-we-know-now).

## Tasks

1. **Setup.** Set up the game when the lobby opens, and write each choice to the game's configuration at once. Commit: `refactor(agents): set up the game when the lobby opens`.
2. **Game settings.** Show the settings of the game's **Host Game** screen, with the layout and control instances of `HostGame.xml`. Hide **Private Game**, which stays on, and the turn phase, which the [turn styles](turn-styles.md) replace.

   Give the lobby as many seats as the map size has players by default, with no limit of 8. Commit: `feat(agents): show the multiplayer game settings in the lobby`.
3. **Pickers.** Open the game's own windows for the city-states, natural wonders, and leader pools, as `HostGame.lua` does. Commit: `feat(agents): pick city-states, wonders, and leader pools in the lobby`.
4. **Leaders.** Lay out each seat like a player's row in `StagingRoom.xml`, with its player type, player color, civ icon, and leader portrait. Fill the leader dropdown with `SetupLeaderPulldown`, and replace `CheckExternalEnabled` in the lobby's own state so that it isn't locked.

   Warn before the start when more seats use a leader pool than it has leaders, as `ShouldShowLeaderPoolWarning` in `AdvancedSetup.lua` does.

   Commit: `feat(agents): choose leaders in the lobby`.
5. **Difficulty.** Give each AI seat a difficulty dropdown with `SetupHandicapPulldown`. Test that it changes that AI's bonuses, and no other player's. Commit: `feat(agents): choose each AI's difficulty in the lobby`.

Buttons that add and remove seats, and teams, aren't part of this step.

## Done when

A game starts with the settings, the leaders, and the difficulties that the lobby shows. A setting that another mod adds to the setup database shows in the lobby, and the game starts with its value.

On a huge map, the lobby has 12 seats. Beside the game's staging room, the lobby's seats show the same parts in the same style.

## Record

- [design/agents/slot-type/agent-option.md](../../design/agents/slot-type/agent-option.md): what the lobby sets, and which of the game's screens it looks like.
- [design/agents/sweat-level.md](../../design/agents/sweat-level.md#ai-difficulty): the difficulty of each AI seat as built.
- [findings/lua/front-end/game-setup.md](../../findings/lua/front-end/game-setup.md): what a player's difficulty changes in a hosted game.
