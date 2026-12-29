# Your own screen

Keep your screen yours while the agents' turns end, and shorten the pause. Part of [phase 4](README.md).

The fixes are in [your-screen-switch.md](../../findings/tuner/your-screen-switch.md#the-fixes), and the cause of the pause is in [switch-pause.md](../../findings/lua/computer-slots/switch-pause.md#the-first-pause).

The tests changed the game's UI states through the tuner. A mod has to load its code there another way, so each task says how.

## Tasks

1. **View and camera.** Keep the local observer yours in the switch itself, and hold the camera in the agent players mod's UI script. Commit: `feat(agents): keep your view while agents end their turns`.
2. **Pause.** Skip the color calls of `CityBannerManager` during a switch. The game's script loads every imported file whose name starts with `CityBannerManager_`, so put the fix in one. Commit: `fix(agents): shorten the pause at each switch`.
3. **Unit flags.** Hide the agents' flags under your fog. `UnitFlagManager.lua` loads no extra files by prefix, so replace it with a file that includes the script it replaces. Test it with the Barbarian Clans mode, which does the same. Commit: `feat(agents): hide agents' unit flags under your fog`.
4. **Panels.** Without the panels override, your panels show the agent's for about 5 s late in a game. With it, every late local game [crashed or froze](../../findings/lua/computer-slots/stall-cause.md#which-fix-it-comes-with).

   Play 15 late rounds of a hosted game with it. Add it only if none crashes or freezes, and otherwise record what still shows. Commit: `docs: test the panels override in long hosted games`.
5. **Game over screen.** The game shows it when the local player is defeated, so an agent defeated at its switch [shows it to you](../../findings/state/victories/game-end.md#what-we-know-now), and your own defeat during a switch doesn't.

   Show it only when the last person is defeated, or when a person or an agent wins. Show a win from your view, whoever is the local player. Ask first whether an AI civ's win shows it too, as it does now.

   `EndGameMenu.lua` loads every imported file whose name starts with `EndGameMenu_`, so put the fix in one. Test each case during a switch. Commit: `fix(agents): show the game over screen only when the game is over`.

## Done when

In 10 late rounds with two agents, no recording shows an agent's land, fog of war, or unit flags, and your camera stays where you left it. An agent's defeat at its switch shows you no game over screen. The last person's defeat shows one, and so does an agent's win, from your view.

## Record

- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#your-own-screen): the fixes as built, and whether the panels stay yours.
- [findings/lua/computer-slots/switch-pause.md](../../findings/lua/computer-slots/switch-pause.md#questions): where the fix goes, and the colors of a new city.
- [risks/games.md](../../risks/games.md): the pause and the panels override.
