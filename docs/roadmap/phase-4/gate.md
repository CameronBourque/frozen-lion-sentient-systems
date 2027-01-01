# Phase 4 gate

Play against two agents in a hosted game and in a local one, each with at least one reload to an earlier save. Part of [phase 4](README.md).

## Tasks

1. **Finding.** Add `docs/findings/agent-runs/phase-4-gate.md*` with the gate, a method, and the checks below. List it in the folder's index. Commit: `docs: add the phase 4 gate finding`.
2. **Hosted game.** From the lobby, start a game with you and two agents, with simultaneous turns. Play until both agents have met you, and for at least 30 turns. Check that:

   - Each agent plays each turn once, and no round waits for a second click from you.
   - Your screen stays yours, with no cover card.
   - A deal from you to an agent gets an answer, and an agent's request reaches you with its name.

   Commit: `docs: record the phase 4 gate game`.
3. **Reload.** From the lobby, load a save from at least five turns earlier. Check that:

   - Each agent's plan and journal hold nothing from after that save.
   - Both agents play on for at least 5 turns, and you keep your seat.
   - The evaluation report leaves out the turns that the load undid.

   Commit: `docs: record the phase 4 gate reload`.
4. **Local game.** Put Steam in offline mode, and load a save of the hosted game from the lobby. Play at least 10 turns, load a save from at least five turns earlier, and play 5 more. Then start a new local game, and play 5 turns.

   With Steam online, disconnect the network during a hosted game. Check that **Load Game** in the pause menu loads a save as a local game.

   Make the checks of tasks 2 and 3 again. Also check that an agent answers an AI's request, and that no round stops. Commit: `docs: record the phase 4 gate in a local game`.

A fix that a task needs goes in its own `fix:` pull request first.

## Done when

Every check passes, and the finding records the run.

## Record

- `docs/findings/agent-runs/phase-4-gate.md*`: the run and its checks.
