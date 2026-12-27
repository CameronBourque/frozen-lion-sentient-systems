# Lobby

Add the **Sentient Systems** entry to the main menu, and the lobby that it opens. Part of [phase 4](README.md).

How a test mod did both is in [own-lobby.md](../../findings/lua/front-end/own-lobby.md#method). The button and the screen need a replaced `MainMenu.lua`, and the code that hosts a game [has to be in that file](../../findings/lua/front-end/mod-lua.md#what-we-know-now).

## Tasks

1. **Main menu test.** Answer question 1 in [mod-lua.md](../../findings/lua/front-end/mod-lua.md#questions) with the Workshop mod that the finding names.

   Test whether our file can load the game's own `MainMenu.lua` by its path and add to it. Then the repo holds no copy of the game's file, and a game update can't make ours stale. Commit: `docs: test two mods that replace the main menu`.
2. **Menu entry.** Add **Sentient Systems** with **Local** in its submenu. Leave out **Online**, which isn't planned yet. Commit: `feat(agents): add a main menu entry`.
3. **Lobby.** Open the lobby from **Local**, with a row for each seat. A seat is a human or an AI, seat 0 is yours, and the lobby closes with its button and with Esc. Commit: `feat(agents): add the lobby`.

## Done when

**Local** opens the lobby after a start of the game and after an exit from a game, each seat's player can change, and the game's own menu entries still work.

## Record

- [findings/lua/front-end/mod-lua.md](../../findings/lua/front-end/mod-lua.md): which `MainMenu.lua` wins, and whether ours can load the game's.
- [design/agents/slot-type.md](../../design/agents/slot-type.md#agent-option): how the menu entry is added.
