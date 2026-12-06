# Actions

The game calls the action API wraps, with the reasons their checks give. See the [findings index](../README.md).

| File | Topic |
| --- | --- |
| [move-unit.md](move-unit.md) | The game calls the move action uses, the checks on a move, and the war dialog |
| [action-timing.md](action-timing.md) | How long after an action request the game shows its effect, in the core mod's UI state and in `GameCore_Tuner` |
| [move-routes.md](move-routes.md) | The route the game draws for a move, the gap after founding a city, and moves whose route breaks in unrevealed tiles |
| [unit-orders/](unit-orders/README.md) | The game calls the stances, auto-explore, the orders on a unit's tile, and upgrades use, and the reasons their checks give |
| [stacked-units.md](stacked-units.md) | What the game's checks say about a unit that shares its tile with another of its formation class, and the reason the core mod gives |
| [builder-jobs.md](builder-jobs.md) | The game calls the builder jobs and adding production use, and the reasons their checks give |
| [formations.md](formations.md) | The game calls that form corps, armies, and formations, and the units each lists |
| [air-moves.md](air-moves.md) | The game calls rebase, deploy, airlift, and paradrop use, and the tiles each lists |
| [attacks.md](attacks.md) | The game calls the ranged, air, melee, city, and priority target attacks use, and the war check |
| [wmd-strikes.md](wmd-strikes.md) | The game calls that launch a nuclear or thermonuclear device from a unit or a missile silo, and the war check |
| [great-people.md](great-people.md) | The game calls that activate a great person and harvest a wonder, and the reasons their checks give |
| [great-people-screen.md](great-people-screen.md) | The game calls that recruit, pass, and patronize a great person, and the checks the game doesn't make |
| [spies.md](spies.md) | The game calls that start a spy mission or a trip and choose an escape route, and the reasons their checks give |
| [religious-units.md](religious-units.md) | The game calls that found a religion, spread it, heal followers, evangelize a belief, launch an inquisition, and condemn a heretic, and the reasons their checks give |
| [trade.md](trade.md) | The game calls that start a trade route and plunder one, and the reasons their checks give |
| [production.md](production.md) | The game call that sets a city's production, how the panel replaces or queues an item, and the reasons its checks give |
| [purchases.md](purchases.md) | The game calls that buy a unit, a building, or a tile, and the reasons their checks give |
| [envoys.md](envoys.md) | The game call that sends envoys to a city-state, and the checks the game doesn't make |
| [great-works.md](great-works.md) | The game calls that move a great work and choose an artifact, and the checks the game doesn't make |
| [world-congress.md](world-congress.md) | The game calls that vote in a World Congress session and make a proposal, how Favor limits them, and the popups the session leaves |
| [dedications.md](dedications.md) | The game call that makes an era's dedications, and the checks the game doesn't make |
| [city-fate.md](city-fate.md) | The game call that keeps, razes, liberates, or refuses a captured or rebelled city, and the checks the game doesn't make |
| [governors.md](governors.md) | The game calls that appoint, promote, and assign a governor, and the checks the game doesn't make |
| [religion.md](religion.md) | The game calls that found a pantheon and a religion and add a belief, and the checks the game doesn't make |
| [research.md](research.md) | The game calls that set and queue the tech and the civic in research, and the checks the game doesn't make |
| [policies.md](policies.md) | The game calls that set the policies in every slot, pay the unlock, and change the government, and the checks the game doesn't make |
| [diplomacy.md](diplomacy.md) | The game calls that accept and reject a deal, and how the session closes |
| [ai-sessions.md](ai-sessions.md) | The game calls that read and answer a session an AI opens with no deal, the options of each statement, and what an open session stops |
| [ai-requests.md](ai-requests.md) | What the AI's requests and promises offer, and what each answer does |
| [first-meetings.md](first-meetings.md) | The sessions an AI opens when it and the player first meet, and how a second meeting waits behind the first |
| [war-and-peace.md](war-and-peace.md) | The game calls that declare war and propose peace, and the leader screen they leave open |
| [end-turn.md](end-turn.md) | The game call that ends the turn, and how the end-turn blockers interact with it |
| [end-turn-holds.md](end-turn-holds.md) | What keeps an end turn request from ending the turn: a leader screen and the cinematic popups |
| [popups.md](popups.md) | The popups that lock the event queue and wait for a click, and the steps that close each one |
| [congress-popups.md](congress-popups.md) | The screens a World Congress session opens, and how the core mod closes each one |
| [in-game-dialogs.md](in-game-dialogs.md) | The small dialogs raised through the shared `InGamePopup` context, such as unit captured, and how to close them |
| [plain-popups.md](plain-popups.md) | The popups that hold nothing but keep the player from the pause menu, and how the core mod closes or turns off each one |
