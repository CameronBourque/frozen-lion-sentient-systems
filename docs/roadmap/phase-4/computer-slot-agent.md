# Agent in a computer slot

Test whether the native AI can be held back for one civ in a computer slot, so an agent can play it. Part of [phase 4](README.md).

This is question 1 of the [computer slot test](../../design/agents/slot-type.md#computer-slot-test). The tuner stays open, because the game is single player. How to mark the player as an agent, question 4, is in the [Agent option test](agent-option-test.md).

## Tasks

1. **Finding.** Add `docs/findings/lua/computer-slots.md*` with the test's questions, a method, and the facts that [lua/slots.md](../../findings/lua/slots.md) already holds about computer slots. List it in the folder's index. Commit: `docs: add the computer slot finding`.
2. **Native AI.** In a single-player game, try each way to stop the AI from moving one computer player's units and cities, such as the calls that `AutoplayManager` uses. Check over two turns that its units stay put. Commit: `docs: test holding back the native AI for one civ`.
3. **Reload.** Save, quit to the main menu, and load the save. Check that the way that worked still holds the AI back, or how to apply it again on load. Commit: `docs: test the held-back native AI across a reload`.

## Done when

The finding answers question 1 of the computer slot test with one way to hold the native AI back, or says that no way works. The other computer slot tests use that way.

## Record

- `docs/findings/lua/computer-slots.md*`: the methods and results.
- [design/agents/slot-type.md](../../design/agents/slot-type.md#computer-slot-test): link the answer.
- [risks.md](../../risks.md): if no way holds the AI back, name the fallback.
