# Requests for another player

Test which requests act for a player who isn't the local player, such as an agent in a computer slot. Part of [phase 4](README.md).

This is question 2 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test).

## Tasks

1. **Unit and city requests.** Hold back the native AI for one computer player the way [hold-back.md](../../findings/lua/computer-slots/hold-back.md#method) does, which makes that player the local player during its turn. Through the core mod's actions, move one of its units, change one city's production, and buy one item:
   - during its held-back turn, while it is the local player;
   - during player 0's turn, while it isn't.

   Check each result on the map and in `Lua.log`. Commit: `docs: test unit and city requests for another player`.
2. **Empire requests.** Run research, civics, a policy change, and an end turn for the same player. Commit: `docs: test empire requests for another player`.
3. **List.** Read the core mod's action calls for each use of `Game.GetLocalPlayer()`, and list the ones a fix needs. Commit: `docs: list the actions that assume the local player`.

## Done when

`docs/findings/lua/computer-slots/requests.md` says which requests act for another player, and which actions need a fix.

## Record

- `docs/findings/lua/computer-slots/requests.md`: the results and the list.
- [actions-for-playing-player.md](actions-for-playing-player.md): name the actions to fix.
