# Reads

How the bridge reads the core mod's JSON: the stash reader, and the readers of the game facts, the state, the choices, the trees, and placement. Part of the [bridge](README.md).

- **Stash reader.** `call(name, args, schema, what)` on the [game client](game-client.md) reads JSON that the core mod keeps in its [stash](../mod/json.md#stash), and returns every failure as `{ ok: false, error }`.
- **Game facts.** `readGame(client, playerID?)` in `src/game/game.ts` reads the turn, the player that an MCP client acts for, its name, and the checkpoint ID through the stash reader, with the call `SentientSystems_GetGame([<playerID>])`. With a player ID, the facts are that player's. See [game.md](../mod/game.md).
- **Checkpoint IDs.** `src/memory/checkpoints.ts` reads the game's [checkpoint IDs](../mod/game.md#checkpoint-id) on each connect, with the call `SentientSystems_GetCheckpoints()`.
- **State.** `readState(client, playerID)` in `src/state/state.ts` reads one player's [state](../mod/state.md) through the stash reader, with the call `SentientSystems_GetState(<playerID>)`.

  The schema isn't strict, so a field from a newer core mod is dropped instead of failing the whole state. Each section's schema has its own file in `src/state/`, such as `cities.ts`, to match the core mod's file for that section in `Scripts/State/`.
- **Choices.** `readChoices(client, playerID, cityID?)` in `src/choices/choices.ts` reads one player's [choices](../mod/choices.md) through the stash reader, with the call `SentientSystems_GetChoices(<playerID>[, <cityID>])`.

  Its schema drops unknown fields in the same way, and each choice's schema has its own file in `src/choices/`, such as `production.ts`, to match the core mod's file for that choice in `Scripts/Choices/`.
- **Trees.** `readTechTree(client, playerID)` and `readCivicTree(client, playerID)` in `src/trees/research.ts` read one player's [tech tree and civic tree](../mod/trees.md) through the stash reader, with the calls `SentientSystems_GetTechTree(<playerID>)` and `SentientSystems_GetCivicTree(<playerID>)`.

  Its schema drops unknown fields, as the state's does. `readGovernorTree(client, playerID)` in `src/trees/governors.ts` reads one player's [governor tree](../mod/trees.md) the same way, with the call `SentientSystems_GetGovernorTree(<playerID>)`.

  Each kind of tree has its own file in `src/trees/`, to match the core mod's file in `Scripts/Trees/`: `research.ts` for the tech and civic trees, and `governors.ts` for the governor tree.
- **Placement.** `readPlacement(client, playerID, cityID, type)` in `src/placement/placement.ts` reads where a city can place one district or wonder, through the stash reader, with the call `SentientSystems_GetPlacement(<playerID>, <cityID>, "<type>")`.

  The game client [quotes the type](game-client.md#lua-text), so any text stays inside the Lua string.

## Decisions

| Decision | Reason |
| --- | --- |
| `readState` and `readChoices` return failures instead of throwing them | A state can fail for ordinary reasons, such as a game that is loading. The agent loop decides what to do, and a bad state never crashes the bridge |
| The state and choices schemas drop unknown fields | The bridge and the core mod release together, but a user can update one first. Dropping a new field keeps the rest of the state usable |
| Each schema spreads the shape of `POSITION`, so `x` and `y` stay flat in the JSON, and an action takes a `Position` | The JSON and the Lua that writes it don't change. A record that holds a position, such as a tile or a rival city, passes to an action as it is |
| A nested object gets a name when the same idea appears twice or a function takes it | A name says that two copies are one idea. Objects with the same keys and different meanings stay inline, such as the outcome text and the vote counts of a resolution, and so does an object that appears once |
