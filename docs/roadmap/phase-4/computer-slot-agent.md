# Agent in a computer slot

Test whether the native AI can be held back for one civ in a computer slot, and how the mod can mark that player as an agent. Part of [phase 4](README.md).

These are questions 1 and 4 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test). The tuner stays open, because the game is single player.

## Tasks

1. **Finding.** Add `docs/findings/lua/computer-slots.md*` with the test's questions, a method, and the facts that [lua/slots.md](../../findings/lua/slots.md) already holds about computer slots. List it in the folder's index. Commit: `docs: add the computer slot finding`.
2. **Native AI.** In a single-player game, try each way to stop the AI from moving one computer player's units and cities, such as the calls that `AutoplayManager` uses. Check over two turns that its units stay put. Commit: `docs: test holding back the native AI for one civ`.
3. **Agent mark.** Try a player property, a game configuration value, and a modifier attached with `AttachModifierByID`. For each one, check that `SentientSystemsCore_UI` reads it for that player, and that it survives a save and reload. Commit: `docs: test ways to mark a player as an agent`.

## Done when

The finding answers questions 1 and 4 of the computer slot test, or says that no method works.

## Record

- `docs/findings/lua/computer-slots.md*`: the methods and results.
- [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test): link the answers.
- [risks.md](../../risks.md): if no method holds the AI back, name the fallback.
