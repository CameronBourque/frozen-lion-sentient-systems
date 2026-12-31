# Core mod state

How the core mod builds one player's view of the game. Part of the [core mod](README.md).

## State serializer

It builds a view of one player's game from that player's own visibility data, never from what is on screen. A map reveal that changes only the view can then never leak hidden information to an agent.

A reveal that writes the player's visibility data, such as FireTuner's **Reveal All**, does leak it. See [findings/state/tile-visibility.md](../../../findings/state/tile-visibility.md#firetuners-map-reveal).

The view holds what a player sees on these screens, grouped by screen. The list below shows what it holds now, and the [roadmap](../../../roadmap/README.md) says when the rest comes:

- **The map.** Revealed tiles, the player's units, and the rival cities and units the player can see, with the religion of each city and the religion and religious strength of a religious rival unit.

  Each unit has what it is doing, its attacks left, its builder charges, and its formation. A religious unit has its religion, its religious strength, and its spread and heal charges, and a great person its class, individual, and action charges.
- **The city panel, and the City Status tab of Reports.** Each city's yields, growth, housing, amenities, loyalty, defense, districts, production, growth rate status, war weariness, governor, power, and religion.

  A city's power is its status, the usable and required power, and what gives it power and needs it, with Gathering Storm. A city's religion is its majority, the pressure it exerts, the religion it will convert to and when, and the followers and pressure of each religion present.
- **The Next Turn button and the turn counter.** The current turn, and what blocks the end of the turn. The turn stays the same when the game cancels the end of the turn, so the agent can tell its turn started again.
- **The top bar.** The gold and faith balances, the science, culture, faith, gold, and tourism per turn, the trade route capacity, the nuclear and thermonuclear devices, and, with Gathering Storm, diplomatic favor.
- **The unit panel and the missile silo banner.** For each device the player has, the units and silos that can launch it now.
- **The Yields tab of Reports.** Income by source, building and unit upkeep, deal payments, and net income per turn.
- **The Resources tab of Reports.** Strategic and luxury resources, and, with Gathering Storm, strategic stockpiles.
- **The Era Progress panel.** The era, era score, current age, the thresholds for the next age, turns until the next era, and the active effects.
- **The Great People screen.** Each candidate's era and effect, each met player's recruit progress, points per turn, and the gold and faith patronage costs.
- **The City-States screen.** Envoy tokens, the bonuses of each kind of city-state, and each city-state's envoys, suzerain, suzerain bonus, resources, quests, war status, and the players with envoys there.
- **The Governors panel.** The appointed governors, their cities, and their promotions.
- **The Religion screen.** The pantheon, the religion, and its followers.
- **The diplomacy screens.** War or peace with each met player, possible wars, denouncements, proposed deals, relationships, grievances, and agendas.

  The leader screens that offer an agent player only a goodbye, such as a comment, are closed by the core mod as they arrive. What the leader said stays with that player until the end of the next turn. It is lost when the game loads.

  The other leader screens open with the player, such as a request or a first meeting, are their own section, with what the leader says and the options the screen offers.

  No game call returns a screen's statement, so the core mod keeps it as it arrives, for a person too. An agent that takes over the seat can then answer the screen.

  A screen queued behind another looks open to every game call, so while one has its statement up, the others are listed as queued. After a load it lists an open screen as unknown, which only the goodbye can close.
- **The Trade Overview.** The player's routes, with the yields of both ends, the routes of other players that end in the player's cities, and the tourism bonus of a route.

  Its Available Routes tab is too large for the state, so `SentientSystems_GetCityRoutes(playerID, cityID)` returns it as JSON for one city on demand. It raises an error for a city the player doesn't have.
- **The Espionage screen.** The spy capacity, each spy of the player: idle, on a mission, traveling, or captured, the districts and Gain Sources boosts of the other majors' cities, the last 10 missions with their outcomes and loot, and the other players' spies the player holds.
- **The Great Works screen.** Every great work slot of the player's cities with its kind and work, each building's theming progress, and the totals: the works, the display spaces, and what they provide.

  Where a work can move is too large for the state, so `SentientSystems_GetGreatWorkMoves(playerID, workIndex)` returns it as JSON for one work on demand. It raises an error for a work the player doesn't have.
- **The Tourism lens.** On each of the player's own tiles with tourism: the tourism each turn, the visiting tourists, what gives it, and the lifetime tourism, as the lens's banner and its tooltip show them.
- **The Appeal lens.** On each revealed land tile and natural wonder: its appeal, as the tooltip and the lens show it, left out when 0.
- **The plot tooltip.** On each revealed tile with nuclear fallout: the turns it has left.
- **The Continent lens.** The index of each tile's continent, and a list of the continents the player has revealed with their types and names, as the lens and the tooltip show them.
- **The popups the core mod closes.** A unit the player lost to a capture or captured, and a rock band's concert result, as the unit captured and rock band popups word them. Each stays until the end of the next turn, and is lost when the game loads.

  The spy mission popup needs no entry, since the Espionage screen's mission history has the result.
- **World Rankings and the leader panel.** The scoreboard and victory progress, as World Rankings shows them. Each met player's score, military strength, and science, culture, gold, and faith per turn, as the leader panel at the top right shows them.

The scoreboard lists every player in the screen's order. A met player has their ID and the values the screen shows, and an unmet player has only their place, as the screen shows a `?` icon.

A feature that isn't in the ruleset, such as loyalty without the Rise and Fall expansion, is left out.

## Files

`SentientSystems_GetState(playerID)` in `Scripts/State/SentientSystemsCore_State.lua` returns the view as JSON, and the UI script loads it with `include`. The bridge reads it through the stash.

The events come from `Scripts/SentientSystemsCore_Events.lua`, which the UI script fills from `Events.UnitCaptured`, `Events.PostTourismBomb`, and `Events.GoodyHutReward`. It keeps them for a person too, so an agent that takes your seat reads what happened last turn.

A village reward names its kind, not its amount, as [village-rewards.md](../../../findings/state/village-rewards.md) explains. The move actions add the moves they cancel, as [units.md](actions/units.md#moves) says. Core adds each [held request](../../architecture/held-requests.md) that failed.

Each section of the view has its own file in `Scripts/State/`, such as `SentientSystemsCore_StateCities.lua`, which defines one global, such as `SentientSystems_GetCityStates(player)`. The state file loads each one and puts the sections together.

The shape of each section is in the schemas in [packages/core/bridge/src/state/](../../../../packages/core/bridge/src/state).

## Visibility

`Scripts/SentientSystemsCore_Visibility.lua` answers what a player knows: which tiles are revealed or visible, which units are visible, and whom it has met. The state, choices, and actions all ask it, so an agent can act on each tile and unit its state lists.

- **Tiles.** The answer comes from the [gameplay script](README.md#gameplay-script), which is right for every player.
- **Units.** A unit shows only on a tile that the player sees, and a spy never does. For a stealthy unit, the game's own [`GetBestDefender`](../../../findings/state/stealthy-units.md#the-call-that-knows) says whether the player has found it.

## Decisions

| Decision | Reason |
| --- | --- |
| State comes from the player's visibility data, not the screen | A map reveal that changes only the view can never leak to an agent |
| The `continents` list comes from the tiles that the state already holds | The game's own list follows the local player, so an agent would learn of continents that only you have found |
| The game says which stealthy units a player has found | A rule of the mod's own would need each unit's line of sight |
| One file answers what a player knows, and no other script in the UI state reads `PlayersVisibility` or calls `HasMet` | The UI state's own tiles are old for an agent beside you. With one file, a new section or action can't read them by mistake |
| Tile contents come from the live plot, as the tooltip shows them | A player learns a tile's contents by hovering over it. The map's resource icons come from the `RESOURCES` layer, which is empty on tiles revealed without being seen, such as near a rival's city. The tooltip still shows them |
| The state includes the scoreboard and victory progress | A human sees it, and sweat levels measure against it |
| Find the state size by measurement | No useful budget exists before the first full game |
| Available routes are a function of one city, not a state section | The tab lists every origin and destination pair, 305 routes and 119 KB in one game, and one city is at most 8 KB. The choice lists only the cities where an idle trader stands |
| Where a great work can move is a function of one work, not a state section | Every movable work lists the slots it fits or swaps with, 191 in one game and about 26 KB once the art unlocks, more than the section itself. One work is under 2 KB, and the move action can check a request with it |
| City religion is part of the cities and rivals sections | It comes to about 310 bytes a city, so 11 cities add about 3.4 KB. A rival city on a revealed tile has it too, as its banner shows it, at about 230 bytes, which is 11 KB for 47 cities |
| The scoreboard lists unmet players as places only | World Rankings shows how many players there are, their order, and whether an unmet one leads, but not who they are |
| WMD launchers are their own section, grouped by device | It answers what can launch a device now, with no field on every unit and tile. 100 launchers take 2 KB grouped, or 8.5 KB as one entry each. With no devices it is left out, and skips the checks |
| The core mod closes a goodbye-only leader screen, and the diplomacy section keeps what the leader said | The AI turns wait while a session is open. A human sees the text, so an agent in either slot does too. See [computer-slot-requests.md](../../../findings/actions/diplomacy/computer-slot-requests.md). Messages are small, so they share the section |
| The leader screens with a choice are their own section, apart from diplomacy | Like a proposal, each is a decision that waits for the agent, and the AI turns wait with it. The messages record what happened, so they stay in diplomacy |
| The text of a popup the core mod closes is its own section, events, filled from the game's events | The popup only knows the local player, and the events name every player. One section holds every such text, since none has a home of its own |
| Each state section has its own file in `Scripts/State/` | The state grows with every section, and one file would pass 1,000 lines. A file per section keeps each one and its tests small. `include` finds a file by name in any folder, so the folder only groups the files |
