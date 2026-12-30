# Your own screen

Keep your screen yours while the agents' turns end, and shorten the pause. Part of [phase 4](README.md).

The fixes are in [your-screen-switch.md](../../findings/tuner/your-screen-switch.md#the-fixes), and the cause of the pause is in [switch-pause.md](../../findings/lua/computer-slots/switch-pause.md#the-first-pause).

The tests changed the game's UI states through the tuner. A mod has to load its code there another way, so each task says how.

Every fix asks one question: who is the [viewer](../../design/agents/cover-and-spectator.md#the-viewer)? Task 1 builds the answer, and the other tasks read it.

## Tasks

1. **Viewer and view.** Pass the viewer to `SentientSystems_SwitchSeat` with the player who gets the seat. The gameplay script moves the seat, sets the local observer back to the viewer, and shares the viewer in `ExposedMembers.SentientSystemsAgents`.

   Commit: `feat(agents): keep your view while agents end their turns`.
2. **Camera.** Hold the camera in the mod's UI script. Read its position right before each switch, not when you end your turn, because you can move it while an agent thinks. Set it again on `Events.LocalPlayerChanged`, before the next switch starts.

   Commit: `feat(agents): keep your camera while agents end their turns`.
3. **Pause.** Skip the color calls of `CityBannerManager` inside its `OnLocalPlayerChanged` only, so that a new city still gets its colors. The game's script loads every imported file whose name starts with `CityBannerManager_`, so put the fix in one.

   Release it with task 1, because keeping your fog of war [makes each switch to an agent pause longer](../../findings/lua/computer-slots/switch-pause.md#the-second-pause). Commit: `fix(agents): shorten the pause at each switch`.
4. **Unit flags.** Show an agent's flag only on a tile that the viewer sees. Check it when the game sets the flag's fog state, and again when the unit moves, or a trader's flag [stays on land you can't see](../../findings/tuner/local-screen.md#what-we-know-now).

   `UnitFlagManager.lua` loads no extra files by prefix, so replace it with a file that includes the script it replaces. The Barbarian Clans mode replaces it too, so include `UnitFlagManager_BarbarianClansMode` when that mode is on.

   Test that the mode's bribe and incite icons still show. Commit: `feat(agents): hide agents' unit flags under your fog`.
5. **Great Wall.** An agent's Great Wall [showed through your fog](../../findings/tuner/local-screen.md#what-we-know-now) after a switch back. Repeat it on the same save with the camera over the wall, with tasks 1 to 4 on. Then use the plain switch, to learn whether the view call causes it.

   Try these fixes in order, and keep the first one that hides the wall:

   - Set the local observer to the viewer again once the switch back is done.
   - Hide the wall's tiles that the viewer can't see with `UI.AddTemporaryPlotVisibility` and `RevealedState.HIDDEN`. Clear them when the viewer sees them.

   If neither works, record why, and choose between a hook in the DLL and a known gap. Commit: `fix(agents): hide an agent's Great Wall under your fog`.
6. **Panels.** Without the panels override, your panels show the agent's for about 5 s late in a game. With it, every late local game [crashed or froze](../../findings/lua/computer-slots/stall-cause.md#which-fix-it-comes-with).

   Play 15 late rounds of a hosted game with it. Add it only if none crashes or freezes, and otherwise record what still shows. Commit: `docs: test the panels override in long hosted games`.
7. **Game over screen.** The game shows it when the local player is defeated, so an agent defeated at its switch [shows it to you](../../findings/state/victories/game-end.md#what-we-know-now), and your own defeat during a switch doesn't.

   Show it only when the last person is defeated, or when a person or an agent wins. Show a win from the viewer's side, whoever is the local player. Ask first whether an AI civ's win shows it too, as it does now.

   `EndGameMenu.lua` loads every imported file whose name starts with `EndGameMenu_`, so put the fix in one. Test each case during a switch. Commit: `fix(agents): show the game over screen only when the game is over`.

## Done when

In 10 late rounds with two agents, no recording shows an agent's land, fog of war, or unit flags, and your camera stays where you left it. In 5 of them, the camera is over an agent's Great Wall under your fog, and the wall doesn't show.

An agent's defeat at its switch shows you no game over screen. The last person's defeat shows one, and so does an agent's win, from your view.

## Record

- [design/agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md#your-own-screen): the fixes as built, and whether the panels stay yours.
- [design/agents/turn-loop/turn-ends.md](../../design/agents/turn-loop/turn-ends.md#the-local-seat): the switch with a viewer.
- [findings/tuner/local-screen.md](../../findings/tuner/local-screen.md#questions): what draws the Great Wall, and what hides it.
- [findings/lua/computer-slots/switch-pause.md](../../findings/lua/computer-slots/switch-pause.md#questions): where the fix goes, and the colors of a new city.
- [risks/games.md](../../risks/games.md): the pause and the panels override.
