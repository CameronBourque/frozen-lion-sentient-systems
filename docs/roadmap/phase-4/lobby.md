# Lobby

Add the **Sentient Systems** entry to the main menu, and the lobby that it opens. Part of [phase 4](README.md).

How a mod adds the entry is in [menu-entry.md](../../findings/lua/front-end/menu-entry.md#method), and what its screen can do is in [own-lobby.md](../../findings/lua/front-end/own-lobby.md#method). The code that hosts a game goes in the replaced `Test.lua`, because `include` [doesn't find a new file after a game](../../findings/lua/front-end/mod-lua.md#what-we-know-now).

## Tasks

1. **Menu entry.** Add **Sentient Systems** after **Multiplayer**, with no submenu. The submenu [comes with **Online**](../../design/agents/slot-type.md#online), which isn't planned yet. Commit: `feat(agents): add a main menu entry`.
2. **Lobby.** Open the lobby from **Sentient Systems**, with a row for each seat. A seat is a human or an AI, seat 0 is yours, and the lobby closes with its button and with Esc. Commit: `feat(agents): add the lobby`.

## Done when

**Sentient Systems** opens the lobby after a start of the game and after an exit from a game, each seat's player can change, and the game's own menu entries still work.

## Record

- [design/agents/slot-type.md](../../design/agents/slot-type.md#agent-option): how the menu entry is added.
