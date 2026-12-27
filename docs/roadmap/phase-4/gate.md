# Phase 4 gate

Play a game against two agents, with at least one reload to an earlier save. Part of [phase 4](README.md).

## Tasks

1. **Finding.** Add `docs/findings/agent-runs/phase-4-gate.md*` with the gate, a method, and the checks below. List it in the folder's index. Commit: `docs: add the phase 4 gate finding`.
2. **Game.** From the lobby, start a game with you and two agents, with simultaneous turns. Play until both agents have met you, and for at least 30 turns. Check that:

   - Each agent plays each turn once, and no round waits for a second click from you.
   - Your screen stays yours, with no cover card.
   - A deal from you to an agent gets an answer, and an agent's request reaches you with its name.

   Commit: `docs: record the phase 4 gate game`.
3. **Reload.** From the lobby, load a save from at least five turns earlier. Check that:

   - Each agent's plan and journal hold nothing from after that save.
   - Both agents play on for at least 5 turns, and you keep your seat.
   - The evaluation report leaves out the turns that the load undid.

   Commit: `docs: record the phase 4 gate reload`.

A fix that a task needs goes in its own `fix:` pull request first.

## Done when

Every check passes, and the finding records the run.

## Record

- `docs/findings/agent-runs/phase-4-gate.md*`: the run and its checks.
