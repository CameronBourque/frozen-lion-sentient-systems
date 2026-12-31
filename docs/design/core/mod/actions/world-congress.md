# World Congress actions

How the core mod runs the World Congress actions, as the congress screen does. Part of the [action API](README.md).

## Vote in a session

`SentientSystems_VoteInCongress(playerID, votes)` in `Scripts/Actions/SentientSystemsCore_ActionsWorldCongress.lua` casts every vote of the session, submits them, and ends the turn.

A vote on a resolution of the `worldCongress` choice names it by its `type`, with `option`, A or B, from its `options`, `target`, the `index` of one of its `targets`, and `votes`. Every resolution needs one, as on the screen.

A vote on a proposal names it by its `type` and `target`, with `votes`, and `against` to oppose it. A proposal left out is an abstention.

A competition, such as the World Games, has no target, so its vote names it by its `type` alone. The game blocks a vote on a proposal whose target the player hasn't met, so the action refuses one.

The screen's **Accept** sends one `WORLD_CONGRESS_RESOLUTION_VOTE` for each resolution, then one `WORLD_CONGRESS_DISCUSSION_VOTE` for each proposal, keyed by its sender and target, and then `WORLD_CONGRESS_SUBMIT_TURN` and `UI.RequestAction(ActionTypes.ACTION_ENDTURN)`, so the action does too.

The submit alone clears the session blocker, but no player acts after voting. Without the end turn, the agent's end turn action would refuse, since it had already ended that turn number before the session. See [congress-popups.md](../../../../findings/actions/congress-popups.md).

The action ends the turn through `SentientSystems_RequestEndTurn`, so the [end turn action](turn.md#end-the-turn) refuses a call after the vote. For an agent that isn't the local player, the votes go out at once and only the end turn is [held](../../../architecture/held-requests.md), so the result has no `held`.

It also keeps the turn of each player's last vote, and refuses that player's second vote in the turn.

The session can still show before the turn changes, and a second submit breaks the votes and the Favor they cost.

Its reasons, in order, name a vote already made this turn, no session to vote in, votes that aren't a list, a vote that isn't a table, and an item voted on twice.

For a resolution, they name an option that isn't A or B and a target index out of range. For a proposal, they name one that isn't on the floor or has an unmet target, with those the player can vote on. For either, they name a number of votes outside 1 to the most the session allows.

The last name a resolution with no vote, and votes whose total cost is more than the player's Favor.

On the bridge, the `vote_in_congress` spec in `src/actions/congress.ts` declares the call, with each vote as a table.

## Make a proposal

`SentientSystems_ProposeInCongress(playerID, proposals)`, in the same file, calls a Special Session. Each proposal names one of the `available` proposals of the `worldCongress` choice by its `type` and `target`.

One whose target the player hasn't met has `unmet` in the choice in place of `target`. The agent names it by its `type` alone, and the action finds the ID the request needs. No reason gives an unmet target's ID.

The screen sends one `WORLD_CONGRESS_DISCUSSION_SELECTION` for each ticked proposal, with its target and the hash of its type, and `WORLD_CONGRESS_LOOKED_AT_AVAILABLE` when it closes, so the action does too. An empty list only sends the second, which marks the congress as looked at.

Its reasons, in order, name a congress in session, proposals that aren't a list, and a proposal that isn't a table. Then they name a proposal that isn't available, with those that are, one proposed twice, a disabled one, and proposals whose total cost is more than the player's Favor.

On the bridge, the `propose_in_congress` spec in `src/actions/congress.ts` declares the call.

## Shared rules

The choice and the actions both read the session, so the rules are in `Scripts/SentientSystemsCore_WorldCongress.lua`.

`SentientSystems_GetCongressSession` returns the resolutions, the proposals, and the vote costs while the session blocker is up. `SentientSystems_GetCongressAvailable` returns the proposals the player could make.

Each proposal has `target` as the agent sees it, from `SentientSystems_GetShownPlayer`, and `sender` and `targetID` for the requests. The choice leaves out the last two.

`SENTIENTSYSTEMS_RESOLUTION_OPTIONS` lists a resolution's two options, each with its letter, the number the screen sends, and the column of its text. The session's `options` are built from it.

`SentientSystems_FindResolutionOption` finds an option by its letter or its number. The choice reads each voter's option with it, and the action checks a vote's letter and finds its number.

On the bridge, `RESOLUTION_OPTION` in `src/schemas.ts` holds the same letters for the choice's schema and the vote's type.

## Decisions

| Decision | Reason |
| --- | --- |
| One action casts every vote and submits | The screen sends the votes as one batch, and the Favor check needs all of them |
| A vote's type says whether it is on a resolution or a proposal | The agent copies the type from the choice, and the two never share one |
| A resolution's target is the index of one of its targets | Targets can be players, resources, or great person classes, and the index names any of them |
| The vote action ends the turn after the submit, as the screen's **Submit** does | No player acts after voting, and the end turn action refuses a turn number it already ended before the session. A player who submits again breaks the votes and their Favor |
| The vote keeps its own turn, apart from the end turn request | The session reopens a turn the player already ended, so the end turn request's turn can't refuse the first vote |
| The bridge's agent loop ends the agent's turn after a vote that goes through | The game turn is over, so a later call would end the next turn before the agent reads it, or vote again |
| A vote names a proposal by its type and target | The agent copies both from the choice, and the action finds the sender the request needs |
| A competition has neither `target` nor `unmet` | No player is its target, and an agent can vote on it, unlike on one with an unmet target |
| A proposal can be made against an unmet target, but not voted on | The screen lets the player tick one, with a generic icon, and the game blocks votes on it |
| A proposal takes the type, not its hash | The agent copies the type from the choice, and the action finds the hash in `GameInfo.Discussions` |
| Proposing marks the congress as looked at | The screen does so when it closes, and an agent has no screen to close |
| A vote takes a count and `against`, not a signed count | The agent says which side it is on in words, and the action turns it into the sign the request needs |
