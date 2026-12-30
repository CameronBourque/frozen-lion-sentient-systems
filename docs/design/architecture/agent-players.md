# Agent players

How core knows which players the bridge plays: from the list that the agent players mod sets, or from the bridge's claim on your seat in single player. Part of the [architecture](README.md).

## Player list

The player list holds the IDs of the players that the bridge plays. Core reads it and never guesses who is an agent, so it leaves your popups and your turn alone unless your seat is on the list or the bridge [claims it](#seat-claim).

- **The agent players mod sets the list.** Its UI script reads the [marks](../agents/slot-type/agent-option.md) on each load, and sets the list before the first turn event. A list set too late would make the bridge play your turn.
- **Core reads the list at each check.** It keeps no copy, so a load can't leave an old one behind.
- **A game with only people gets an empty list.** Any mark makes the agent players mod set the list, even when no seat is an agent's. With no marks at all, it sets none.
- **With no list and no seat claim, no player is an agent player.** You can play alone, or with advisors, while the core mod is on.

The two mods share the list, and the functions for held requests, in one table, `ExposedMembers.SentientSystems`. Its `agentPlayers` is the list, an array of player IDs. The game [keeps `ExposedMembers`](../../findings/lua/contexts.md#what-two-mods-share) from one game to the next, even after a mod is turned off, so these rules keep an old list out:

- **Core's gameplay script makes a new table on each load.** A list from an earlier game is then gone. The script [loads before core's UI script](../../findings/lua/script-load-order.md#what-we-know-now), which adds to the table.
- **The agent players mod's UI script loads after core's.** A `LoadOrder` in its `.modinfo` sets this.

## Seat claim

In single player no mod sets a player list, so the bridge tells core that it plays your seat. One agent in single player then needs only core. Core counts the local player as an agent player while the claim is set and there is no list.

- **The agent players mod reads it.** It [opens requests](../agents/turn-loop/turn-ends.md#waiting-requests) only during a claim.
- **The claim is not on the list.** Core's UI script keeps it, set by `SentientSystems_SetSeatClaim()`, and a list always wins over it. So the bridge can't change what the lobby set.
- **A run claims the seat from its start to its stop.** Each connect sets the claim if a run goes on, and clears it if none does. A claim left by a bridge that crashed ends there.
- **An MCP client claims the seat with each action.** The claim ends when the connection leaves MCP or the bridge exits. A read claims nothing, because an advisor reads too.
- **A load clears the claim.** Each load runs core's UI script again. The next connect sets the claim again for a run, and the next action does for an MCP client.

If you take over from an MCP client by hand, your popups keep closing until you leave the MCP connection. A [checkbox in the game](../../roadmap/phase-6/README.md#setup-spectating-and-release) is planned for that.

## Decisions

| Decision | Reason |
| --- | --- |
| The agent players mod tells core which players the bridge plays | Core runs without the feature mods, and a change to the lobby or the marks leaves core alone |
| With no list and no seat claim, no player is an agent player | Core can't tell a person in single player from an agent. A guess closes that person's popups and lets a run take their seat |
| In single player, the start of a run names the agent | You start a run to have your seat played, so you need no lobby and no second mod |
| The bridge's claim is apart from the player list | With both in one list, core would have to track who added a seat, or a stop could erase what the lobby set |
| An MCP client's claim lasts until the connection ends, not until its turn ends | Popups also open during the AI turns, and some of them hold up the game until they close |
| Core makes the shared table, not the agent players mod | Core is the one mod that's always on. A mod that's turned off can't clear what it left |
| Core's gameplay script makes it, not its UI script | It loads first, so both scripts share one table |
