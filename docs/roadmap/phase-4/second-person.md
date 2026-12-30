# A second person at the keyboard

Give each person their own seat in turn, when several people share the computer. Part of [phase 4](README.md).

These games run [one at a time](../../design/agents/slot-type/game-modes.md#turn-styles). Scripts have played such a game, but [no person has](../../findings/tuner/turns/turn-styles.md#questions).

## Tasks

1. **Next person.** Move the local seat to the next person when their turn begins. After the agents' turns end, the mod [switches back](../../design/agents/turn-loop/turn-ends.md) to the person it left. If another person's turn is active by then, go to that person instead. Commit: `feat(agents): pass the seat to the next person`.
2. **Screens.** The Government screen and the leader screen [keep the last player](../../findings/lua/computer-slots/second-person.md#what-we-know-now) after a switch. Refresh both on `Events.LocalPlayerChanged`.

   The mod [holds the camera](../../design/agents/turn-loop/turn-ends.md#the-local-seat) at each switch, so let it go to the next person's capital when the viewer changes. Commit: `fix(agents): show each person their own government`.
3. **Game.** Play 10 turns by hand in two seats, beside an agent. Try a deal between the two people, a load during the second person's turn, and the defeat of one person. Commit: `docs: play two seats by hand`.

## Done when

Both people play 10 turns with the mouse and keyboard, each screen shows the person who plays, and the round goes on after one of them is defeated.

## Record

- [findings/tuner/turns/turn-styles.md](../../findings/tuner/turns/turn-styles.md#questions): the turns played by hand, and question 1.
- [design/agents/slot-type/game-modes.md](../../design/agents/slot-type/game-modes.md): the status of this game mode.
