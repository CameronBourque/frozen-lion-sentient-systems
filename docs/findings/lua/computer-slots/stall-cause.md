# What runs during a stall

Status: open. In two freezes at a late switch in running games on Windows, the main thread was in the same endless loop, called from the notification panel. In the first, the control's table of callbacks held text from other parts of the game.

All four late games with the panels override in every state failed within six rounds. With the notification panel left out, two games played 15 late rounds each.

What the game does when a [late switch stalls it](switch-stalls.md), read from the frozen process. It also covers two crashes at a switch, and which of the fixes for your screen they come with.

## Questions

1. What does the [override](own-panels.md#method) damage in the notification panel? The table was already wrong when the loop read it.
2. Are the stalls of 9 to 21 minutes in [switch-stalls.md](switch-stalls.md#results) this loop? Nothing read those processes.
3. Do the crashes and the freeze have one cause? Each was in a different part of the game, which fits memory damaged earlier. That isn't shown.
4. Does the override fail alone without DeDesync? The one game with the override alone had that mod.

## What we know now

The offsets are from the start of `CivilizationVI.exe`, the DirectX 11 build, in Civ VI 1.0.12.74. Confirmed on Windows, 2026-12-23.

### The freeze

- **One thread is busy, and the rest wait.** The main thread used one full core. No crash dump was written.
- **It never leaves one loop.** Six samples over about 5 s were all between `0x89ec00` and `0x89ec5c`. The loop looks for an empty slot in a table of a control's callbacks, which holds one callback for each mouse event.
- **The table's memory belongs to something else.** Its four slots had no empty mark, which is -1. They held pieces of text, such as `tbl_` and `name`, where the numbers of the mouse events belong. The game fills a new table with -1, so the table was freed or overwritten after that.
- **The notification panel made the call.** The stack named the `NotificationPanel` state and `GameCoreEvent::NotificationAdded`.
- **Our DLL isn't in the loop.** The panel's call reached it with no frame of our DLL in between. That doesn't rule out an effect of its hooks.

### The second freeze

- **It was the same loop.** In a hosted game with the override in every state, five late rounds passed. The game froze about 2 s after player 0's turn ended on turn 101. Confirmed, 2026-12-30.
- **The place was the same.** Five samples were between `0x89ec00` and `0x89ec70`, and the stack named `NotificationPanel`. DeDesync was off and our DLL wasn't there, so neither causes the loop.

### The first crash

- **It was at a switch too.** The dump was written about 5 s after the switch to player 1 on turn 99, with an access violation in `HavokScript_FinalRelease.dll` at `0x375fa`.
- **It was in a handler of `LocalPlayerChanged`.** The stack also held the name of the `TechTree` state.
- **It looks like a stall from outside.** The window stayed up with its last picture, and status requests timed out. Look for a new folder in `%LOCALAPPDATA%\Firaxis Games\Sid Meier's Civilization VI\Dumps`, and check the process's processor use. The crashed game used none.

### The second crash

- **It was at the same switch as the freeze.** The game crashed at the switch to player 2 on turn 98, with an access violation at `0x7b02d6`.
- **It was in the world view.** The stack named `LocalMachineEvent::Camera_SetPosition` and a source file under `Graphics/WorldView`, and no panel.

### Which fix it comes with

The four fixes are in [your-screen-switch.md](../../tuner/your-screen-switch.md#the-fixes):

- **Every game with the override in all states failed.** Three had all four fixes, and one had the override alone. They failed in rounds 3 to 6.
- **Without it in the notification panel, none failed.** Two hosted games played turns 96 to 110 with it in 107 other states, each through a World Congress session. Confirmed, 2026-12-30.
- **No game without it failed.** With the other three fixes and the same orders, one game played 10 full rounds and another played 8.
- **DeDesync alone doesn't explain the second crash.** Steam installed that mod between the runs, so the second crash and the 8 rounds had it, and the others didn't.
- **The override isn't the only cause of stalls.** One of the stalled games in [switch-stalls.md](switch-stalls.md#results) had none of the fixes.
- **Without the fixes, neither happened.** The 23 rounds in [late-turn-ends.md](../../tuner/turns/late-turn-ends.md#local-game-1) used the plain switch on the same save, with the same DLL.
- **A few late rounds can pass with it.** So a test needs more than five rounds to say anything.

## Method

1. Play the rounds in [local-screen.md](../../tuner/local-screen.md#method) until a status request times out.
2. Check for a new crash dump, and read the main thread's processor time twice.
3. With no crash dump, write a small dump of the process with `MiniDumpWriteDump`, six times, 0.7 s apart. Compare the main thread's instruction pointers.
4. Disassemble the loop with `dumpbin /disasm`, and read the table that register `r9` points to with `ReadProcessMemory`.
5. Read the stack for text that names a UI state or an event.
6. Restart the game, and play the rounds again with some of the fixes left out. Give each game the same save, orders, and recording. Compare the mods in `Modding.log` between games.

## Results

| Game | Fixes | DeDesync | Result |
| --- | --- | --- | --- |
| 1 | All four | No | Crash on turn 99, at the switch to player 1 |
| 2 | All four | No | Freeze on turn 98, at the switch to player 2. Still in the loop after 25 minutes, when the test closed the game |
| 3 | All but the override | No | Turns 96 to 105 played, no failure |
| 4 | The override alone | Yes | Crash on turn 98, at the switch to player 2 |
| 5 | All but the override | Yes | Turns 96 to 103 played, no failure |
| 6, hosted | All four | No | Freeze on turn 101, after five full rounds |
| 7 and 8, hosted | All four, with no override in the notification panel | No | Turns 96 to 110 played in each, no failure |
| 9, hosted | All four, with the override in the [mod's four panels](../../../design/agents/cover-and-spectator.md#your-panels) only | No | Turns 97 to 111 played, no failure |

In games 6 to 9, Civ6DllLoader was in the game's folder. Its log shows that it loaded no plugin.

Date checked: running game on Windows on 2026-12-23 and 2026-12-30, and the game files on 2026-12-23.
