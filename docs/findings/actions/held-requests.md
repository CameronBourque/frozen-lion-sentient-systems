# Held requests after a switch

Status: confirmed. In a running game with Gathering Storm, an agent's held requests went out after a switch to it. A held concert right after a held peace was refused, because the peace's session was still open.

What happens when the agent players mod sends an agent's [held requests](../../design/architecture.md#held-requests), and how long to wait between two of them.

## Questions

1. Does a request sent one batch after a peace offer to an AI pass its check? The AI answers in the same session. Only an end turn, which has no checks, was sent after one.
2. Does an AI still answer a peace offer when the end turn follows one batch later? AI 5 stayed at war, and its answer wasn't read.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-29.

- **The hold keeps your turn active.** While you were the local player, the agents' peace offers, concert, and end turns returned `held: true`. Nothing went out, and your turn stayed active.
- **A war doesn't wait.** `SentientSystems_DeclareWar` began player 1's war on AI 7 at once.
- **A send before the switch is safe.** Core held both requests again, and they went out after the switch.
- **A peace blocks the next request in the same call.** Its session was still open, so the concert's check failed with "has a leader screen open with you". The mod had emptied its list, so the concert was lost. A second peace offer failed the same way. The end turn has no checks, and went out.
- **The session is gone at the next batch.** After a peace offer to you, `FindOpenSessionID` returned nil at the first `Events.GameCoreEventPublishComplete`, 0.07 s later.
- **One request per batch works.** Player 2's peace offers to you, to player 1, and to AI 5 all passed their checks, and its end turn followed. The offers to you and to player 1 were pending afterwards.
- **A held concert plays.** With no peace before it, the band played on the wonder after the switch, for 750 tourism.
- **Both agents can vote in one session.** Each vote was taken while you were the local player, and each end turn was held. After your vote and a switch to each agent, the session closed and the next turn began.
- **The installed mod sets itself up.** In a new hosted game with two marked agents, core had `holdRequest` and the player list, and turn 1 ended through both agents' held end turns.

## Method

1. Load the save with agents in human seats on a turn when peace is allowed, as [human-seat-saves.md](../tuner/human-seat-saves.md#method) says. A save from before the agent players mod doesn't load it. Run `SentientSystemsAgents_HeldRequests.lua` in the `InGame` state, and set `holdRequest` in the shared table there.
2. In `GameCore_Tuner`, create a rock band with `UnitManager.InitUnit`, and put it on another player's wonder with `UnitManager.PlaceUnit` and `UnitManager.RestoreMovement`. Name it with `UnitCommandTypes.NAME_UNIT`. Wait 1 s, since the check reads the old tile in the same call.
3. With player 0 as the local player, call `SentientSystems_DeclareWar`, `SentientSystems_ProposePeace`, `SentientSystems_UnitAction` with `concert`, and `SentientSystems_EndTurn` for player 1. Then call `SentientSystems_SendHeldRequests(1)`.
4. End player 0's turn. Close any session that waits for the agent, since it blocks the same checks. Switch with the one-call switch in [human-seats.md](../tuner/human-seats.md#method), and call `SentientSystems_SendHeldRequests(1)` again.
5. For the wait, propose peace as the local player, and log `DiplomacyManager.FindOpenSessionID` at each `Events.GameCoreEventPublishComplete`. Then send a list of held requests one per event.
6. For the vote, load a save with a session up. Call `SentientSystems_VoteInCongress` for each agent, then for player 0, and send each agent's end turn after a switch.
7. For the installed mod, host a new game with `SENTIENT_SYSTEMS_AGENT` set for two seats, and end turn 1 the same way.

## Results

| Send | Requests, in order | Result |
| --- | --- | --- |
| All in one call | Peace to AI 4, concert, end turn | Peace made, concert refused, turn ended |
| One per batch | Concert, end turn | Concert played, turn ended |
| One per batch | Peace to you, to player 1, and to AI 5, then end turn | All sent, turn ended |

Date checked: running game on Windows on 2026-12-29.
