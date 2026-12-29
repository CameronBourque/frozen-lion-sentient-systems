# Held requests after a switch

Status: confirmed. In a running game with Gathering Storm, an agent's held requests went out after a switch to it. A held concert right after a held peace was refused by core's check for an open session, not by the game. That check now leaves out the agent's own sessions.

What happens when the agent players mod sends an agent's [held requests](../../design/architecture.md#held-requests), and which of them block each other.

## Questions

None open.

## What we know now

Players 0, 1, and 2 were human, and you were player 0. Confirmed on Windows, 2026-12-29.

- **The hold keeps your turn active.** While you were the local player, the agents' peace offers, concert, and end turns returned `held: true`. Nothing went out, and your turn stayed active.
- **A war doesn't wait.** `SentientSystems_DeclareWar` began player 1's war on AI 7 at once.
- **A send before the switch is safe.** Core held both requests again, and they went out after the switch.
- **A peace blocked the next request in the same call.** Core's check then counted every open session, so the concert failed with "has a leader screen open with you". The mod had emptied its list, so it was lost. So was a second peace offer. The end turn has no checks, and went out.
- **Only core's check refused it.** With a check that skipped the sessions that the agent had opened, two peace offers, a concert, and an end turn all took effect from one call. So did three peace offers and an end turn.
- **`FromPlayer` tells whose session it is.** `DiplomacyManager.GetSessionInfo` gave the agent's own ID for each peace offer it had sent.
- **An AI answers before the turn ends.** AI 5's `AI_REFUSE_DEAL` came 0.3 s after the call that sent the offer, two more offers, and the end turn. The turn ended 0.2 s later.
- **A deal always opens a session.** `DealManager.SendWorkingDeal` opened one without `DiplomacyManager.RequestSession`. With an AI, it closed by itself after the answer. With another human seat, it stayed open until `CloseSession`.
- **A negotiated peace works the same way.** Peace with 50 gold from player 1, sent with no `RequestSession`, was enacted with AI 4 within 0.1 s. Three other deals went out in the same call.
- **No session request still needs the switch.** Sent while you were the local player, such deals were enacted for no one.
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
5. For the check, log `GetSessionInfo` of each open session before each request, and send a list with two peace offers before a concert.
6. For a deal with no session request, build it as [between-held-back-players.md](diplomacy/between-held-back-players.md#method) does, and leave out `RequestSession`. Read `FindOpenSessionID` in the same call.
7. For the wait, propose peace as the local player, and log `DiplomacyManager.FindOpenSessionID` at each `Events.GameCoreEventPublishComplete`. Then send a list of held requests one per event.
8. For the vote, load a save with a session up. Call `SentientSystems_VoteInCongress` for each agent, then for player 0, and send each agent's end turn after a switch.
9. For the installed mod, host a new game with `SENTIENT_SYSTEMS_AGENT` set for two seats, and end turn 1 the same way.

## Results

| Send | Requests, in order | Result |
| --- | --- | --- |
| All in one call | Peace to AI 4, concert, end turn | Peace made, concert refused, turn ended |
| One per batch | Concert, end turn | Concert played, turn ended |
| One per batch | Peace to you, to player 1, and to AI 5, then end turn | All sent, turn ended |
| All in one call, with the narrower check | Peace to player 2 and to you, concert, end turn | All sent, concert played, turn ended |
| All in one call, with the narrower check | Peace to AI 5, to you, and to player 1, then end turn | AI 5 refused, the others went out, turn ended |
| All in one call, with core's check as built | Peace to AI 4 and to player 2, concert, end turn | AI 4 accepted, the other offer went out, concert played, turn ended |
| All in one call, with core's check as built | Peace to AI 5 and to you, then end turn | AI 5 refused, the other offer went out, turn ended, and the next turn began |

Date checked: running game on Windows on 2026-12-29.
