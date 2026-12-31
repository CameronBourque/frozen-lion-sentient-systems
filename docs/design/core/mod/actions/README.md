# Core mod actions

How the core mod runs actions through the game's own request functions, and the reasons a failed action returns. Part of the [core mod](../README.md).

## Action API

Each action wraps the request function the game's own UI calls, and the game checks legality. A failed action returns its reason. The reason comes from the game's check where it gives one, and from the API's own messages for common cases.

The game's UI Lua files ship as plain text and show which call each screen makes. See the [action findings](../../../../findings/actions/move-unit.md).

| File | Covers |
| --- | --- |
| [units.md](units.md) | Moves, unit orders, stances, attacks, WMD strikes, upgrades, formations, and air and transport |
| [unit-jobs.md](unit-jobs.md) | Builder jobs, adding production, great people, and religious units |
| [cities.md](cities.md) | Production, purchases, trade routes, spy missions, and escape routes |
| [research.md](research.md) | The tech and the civic in research, and their queues |
| [government.md](government.md) | The policies in a government's slots, the paid unlock, and a change of government |
| [religion.md](religion.md) | The pantheon, founding a religion with its beliefs, and adding a belief |
| [great-people.md](great-people.md) | Recruiting, passing, and patronizing a great person |
| [governors.md](governors.md) | Appointing, promoting, and assigning a governor |
| [envoys.md](envoys.md) | Sending envoys to a city-state |
| [great-works.md](great-works.md) | Moving a great work between slots, and choosing an artifact |
| [city-fate.md](city-fate.md) | Keeping, razing, liberating, or refusing a captured or rebelled city |
| [world-congress.md](world-congress.md) | Voting in a World Congress session, and making a proposal |
| [dedications.md](dedications.md) | Making an era's dedications |
| [deals.md](deals.md) | Accepting or rejecting a deal another player proposes, declaring war, and proposing peace |
| [denounce.md](denounce.md) | Denouncing a player, when it is held, and what a refusal says |
| [turn.md](turn.md) | Ending the turn, with the blockers as the reason |
| [changes.md](changes.md) | The records an action changed, in its result, and the watch that waits for the game to show them |

### Results

Every action returns the same JSON, `{ "ok": true }` or `{ "ok": false, "reason": "<text>" }`, with no `reason` when it worked. `SentientSystems_RunAction(name, action, ...)` in `Scripts/Actions/SentientSystemsCore_Actions.lua` builds it, and the UI script loads the file.

The action is a named local function that takes the arguments after it. Its first argument is the player ID, which the [default watch](changes.md#watches-with-no-event) reads. It returns nothing when it worked and the reason as text when it failed.

An action that worked can return a table second, and its fields go in the result beside `ok`. The [end turn action](turn.md) lists the blockers that `force` skipped that way. The bridge reads such a result with the action's own schema, which `sendAction` takes. [changes.md](changes.md) adds `changed` to an ok result.

An ok result with `held: true` is a [held request](../../../architecture/held-requests.md), which hasn't gone out yet, so a peace it proposed has no answer. The bridge reads `held` from every action, and its tool [tells the agent](changes.md#tool-result).

An action that needs the local seat calls `SentientSystems_HoldRequest(name, playerID, ...)` after its checks, just before it sends. When that returns true, the action returns `held` and sends nothing.

The action also calls `SentientSystems_AddHeldAction(name, action, getLabel)`, so core can run it after the switch. `getLabel` names the request in the event that says it failed. The end turn passes none, so it has no event.

`SentientSystems_AddHeldAction(name, action)` names the function that sends the request after the switch. For most it's the action itself, which checks again.

### Answer a leader screen first

`RunAction` refuses every action while another player's leader screen or deal waits on the player, and the action doesn't run.

The reason names the player and points to the session response or the deal response. `SentientSystems_GetWaitingSessionFailure` in `SentientSystemsCore_ActionsDeals.lua` gives it.

A session that the player opened doesn't count, unless the other player's statement waits in it. A peace offer's session [stays open for a moment](../../../../findings/actions/held-requests.md#what-we-know-now) after the action closes it, and the agent's next action can go out in that time. The [end turn](turn.md) is stricter, and refuses for any open session.

Only the player in the seat has a session to answer. An AI's request to an agent beside you [waits as a notification](../../../../findings/actions/diplomacy/human-seat-requests.md#what-we-know-now), so a session open with that agent is your own leader screen.

`SentientSystems_FindSession` in `SentientSystemsCore_Sessions.lua` finds none for a player outside the seat, and every check, state section, and answer reads sessions through it. So the agent keeps playing while you write it a deal, and can't close your screen.

The answers, `RespondToSession` and `RespondToDeal`, still run, and so do `CloseSessions`, which gives none, `GetPeaceResult`, which only reads, and `EndTurn`, which first fails for a turn already ended.

When the core mod saw the statement of one session, the reason names that one. A session queued behind it waits, so answering it would fail. A session the core mod didn't see, as after a load, can still be closed with `CHOICE_EXIT`.

### The public function

The public function is one line that passes its arguments to `RunAction`, so a search for the global finds its parameters and its comment. A Lua error in it comes back as a failure with the error's first line, so the bridge always reads a reason.

The bridge reads the result through the stash. `sendAction` in [actions.ts](../../../../../packages/core/bridge/src/actions/actions.ts) turns a failure to reach the game, or a reply that isn't a result, into a failed result with that error as the reason. The shape is the schema in the same file.

### Specs

Each action is declared once on the bridge, as a spec made with `action` in `src/actions/actions.ts`. A spec holds the tool's name, its description, and its zod fields, then how it reaches the game:

- `lua` names the core mod's public function, and `args` turns the fields into the arguments after the player ID, which comes first. `result` is the action's own schema, when it returns more than `ok`.
- `run` takes the place of the call for an action with logic of its own, such as the wait for an answer in `proposePeace`. `calls` names the Lua functions it calls.
- `refuse` gives a reason to refuse the fields before any call, such as `refuseHalfTile` for an `x` without a `y`.
- `endsTurn` marks an action that ends the turn. `runAction` writes a [checkpoint ID](../../../memory.md#checkpoint-ids) before it, and the [runners](../../../agents/turn-loop/README.md#runners) make no call after it.

A tool with many orders, such as `unit_action` and `recruit_great_person`, is a spec made with `orders`. Its `key` field, such as `action`, picks a row, and each row has its own description, `lua`, `args`, and `refuse`.

The tool's description lists the rows, and its schema puts the key first, then the fields that any row reads.

`runAction({ client, logger }, spec, playerID, input)` runs a spec. The [MCP tool](../../mcp-server/tools.md) and the turn loop's forced end both go through it, and the [game client](../../bridge/game-client.md#lua-text) writes the call as Lua.

Each area's specs live in a file in `src/actions/`, such as `cities.ts` and `turn.ts`, and `ACTION_SPECS` in `src/actions/specs.ts` lists them all.

The [contract test](../../../../rules/testing.md) checks each spec's Lua functions and their parameter counts against the core mod, and parses each action's recorded results with the spec's schema.

A new action is its Lua function in the core mod, a spec in its area's file, and a line in `ACTION_SPECS`, with their tests. A new unit order is a row in `src/actions/units.ts` and a `SentientSystems_AddUnitAction` call in the core mod.

`docs/reference/tools.md` comes from the registered tools, so `npm run tool-reference` writes the new tool there.

## Decisions

| Decision | Reason |
| --- | --- |
| Every action but the answers refuses while a leader screen waits on the player | The AI turns wait for the answer. A first meeting opens in the middle of a move, and an agent that keeps acting can forget it. One check in `RunAction` covers every action, now and later |
| Your open leader screen holds up nothing of an agent beside you | The game [takes the agent's orders](../../../../findings/actions/diplomacy/opening-requests.md#your-leader-screen-beside-an-agent) meanwhile, so nothing needs to wait until you close it. The agent can't read what you write until its switch |
| Every failed action returns a reason | The agent can decide again instead of repeating a mistake |
| Each action is a named local function, and its public function is a written-out one-line wrapper | A search for the global finds its definition, its parameters, and its comment. A helper that defines the global by name would hide all three |
| An action calls one named function per major step, and each step returns the reason or nil | A step can be read alone, and a later action can reuse it. A step that several action files call moves to `SentientSystemsCore_Actions.lua` |
| Each action is declared once, as a spec | Its tool, its fields, its description, and its call change together. Declared once, a new action is one spec and a line in the list, and the tool, its type, and its call can't disagree |
| The spec says that an action ends the turn | The checkpoint and the end of the agent's turn both depend on it. With a list for each, a new action that ends the turn could be missing from one |
| A test checks each spec against the core mod's Lua | The spec and the Lua function are in two languages, so a renamed function, a new parameter, or a new unit action would otherwise fail only in a game |
| A tool with many orders declares each as a row, with the key first in its schema | A row names the one field its call reads, so a field meant for another order never reaches the game. A model writes the fields in schema order, so it picks the order before the fields the order needs |
| Actions have no line limit | Splitting by step keeps them short, and a fixed number would split some steps in the wrong place |
