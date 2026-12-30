# Menu script that fails after a game

After an exit from a game to the main menu, the agent players mod's menu script can stop partway with an error.

This debt blocks no phase or step. It was seen on two of three exits, and a restart of the game loads the script again.

## Now

- `packages/agents/mod/UI/Test.lua` runs again each time the main menu loads. On 2026-12-30, after an exit from a hosted game, `Lua.log` had `Test.lua:90: function expected instead of nil`.
- Line 90 calls `SentientSystems_ListenForStarts()`, from `SentientSystemsAgents_GameStart.lua`. So that `include` probably loaded nothing. A front-end `include` [can do that after a game](../findings/lua/front-end/mod-lua.md#what-we-know-now), with no error.
- The script adds the menu entry before line 90, so the entry should still show. Nothing listens for the lobby's starts and loads, so they should do nothing until a restart. Neither was checked.
- The pause menu's load finishes in the same file, so it should fail too.
- It happened on two of three exits that day. One of the two games had no mods but ours, so another mod isn't the cause. DeDesync was on in the game whose exit worked.

## Proposal

Find the cause first. If the include fails, pick one of these:

- Move the code that must run after a game into `Test.lua`, which loads each time.
- Move the entry to the `MainMenu` state, as [main-menu-script.md](main-menu-script.md) proposes, if its includes still load after a game.

## Questions

- How often does it fail, and does it depend on the game that was left?
- Which of the script's includes load nothing? `SentientSystemsAgents_AutosaveSetting` is another one, and the script uses it on its last line.
- Does it fail without `UI/CityBannerManager_SentientSystemsAgents.lua`, which was new that day?

## Done when

Ten exits in a row log no error, the lobby starts a game and loads one after an exit, and a finding records the cause.
