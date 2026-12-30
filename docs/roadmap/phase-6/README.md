# Phase 6: Full game support, spectating, and release

This phase gives agents the parts of the game they can't see or use yet, makes the mods usable by a nontechnical user, and ships the first release. It adds spectator mode, the launcher, first-run setup, and self-update.

It comes before [personalities and play quality](../phase-7/README.md), because that work is tuned over and over. After the release, each improvement can ship as an update.

**Gate.** A nontechnical user installs the mods and the bridge, sets them up, and watches an agent-only game without editing a file.

## Scope

### Game support

Each of these is added once, and needs no tuning after it works.

- The game's text for the agent's civ and leader abilities and unique items in the system prompt, first, since the [MVP gate run](../../findings/agent-runs/mvp-gate/play.md) agent wasn't told its own bonuses. See [knowledge-files.md](../../design/knowledge-files.md#civ-notes)
- The attacks on the agent's units and cities since its last turn, in the turn message: the attacker's unit and tile as the animation showed them, even once fog hides them, and the damage. A player gets these, and the [MVP gate run](../../findings/agent-runs/mvp-gate/play.md) lost a scout without them. The combat event needs a finding first
- Citizen focus and worked tiles in the state, with an action that changes them
- Each city's next border expansion in the state
- Gossip, and climate and disasters in the state, with the climate stage
- Game mode actions and state: the Apocalypse mode's soothsayer, the Heroes and Legends mode's heroes, the Barbarian Clans mode's clans, the Zombie Defense mode's barricades and traps, and the Monopolies and Corporations mode's corporations, which a great merchant with a charge left founds
- Diplomacy actions beyond answering a proposed deal, declaring war, denouncing, and proposing peace, such as declaring friendship, forming alliances, proposing other deals, and sending gifts
- The agent's notifications in its state, during its turn too, with the [deals and requests that wait for it](../../design/agents/deals-and-wars.md). None of them blocks its other actions:
  - **Read a deal early.** Show its terms before the agent has the seat. An AI's deal [could be read from the sender's side](../../findings/actions/diplomacy/local-game-wars.md#an-ais-deal-while-the-ais-play), so test that for a deal from you and from another agent.
  - **Read a request early.** The notification gives only its summary, such as "Chandragupta has sent you a warning." The options come when it opens at the agent's switch.
  - **Answer early.** The answer needs the seat, so core [holds it](../../design/architecture/held-requests.md) and sends it at the switch.
  - **Leave one for a later turn.** The agent says which to skip, and the agent players mod doesn't open those at its switch, because a deal that opens and closes with no answer [is gone](../../findings/actions/diplomacy/opening-requests.md#a-session-closed-with-no-answer)
- A tool that puts each policy in a slot of the right type, so the agent can call `setPolicies` without matching every slot itself
- Run the [test matrix](../../design/testing.md#test-matrix) for Gathering Storm: map sizes, player counts, and each optional game mode

### Setup, spectating, and release

- Spectator mode setup option, pacing, and camera, including the camera moves that closed popups still start, such as the jump to a natural wonder and its fly-around, and the timeline, great work gallery, and leader screens, which the core mod closes when a spectator opens them in an agent's game
- Map reveal toggle, rendering only. Test the observer view in question 1 of [state/tile-visibility.md](../../findings/state/tile-visibility.md#questions) first
- Launcher shortcut that starts the bridge and the game
- First-run `EnableTuner` setup, with permission
- In-game API key setting
- A stop button and spending limit settings in the game, so a player can [stop an agent](../../design/agents/turn-loop/stopping.md) without leaving the game. Decide whether it is still needed beside the [bridge GUI](../phase-3/README.md)'s stop button.
- A checkbox in the game, for single player, that keeps your popups open while an MCP client has the [seat claim](../../design/architecture/agent-players.md#seat-claim). Decide what it does with the popups that [hold the event queue](../../design/core/mod/README.md#popups), since the client's requests wait until those close
- Missing-bridge message, and the [updates](../../design/distribution.md#updates) of the installed app and the bare executable
- Sign the installer and the bridge executable, so Microsoft Edge and SmartScreen don't block a first install. See the [unsigned executable risk](../../risks/release.md)
- A recommended model in the model picker, with its measured cost for a game, from a short test of a few models
- Bridge release on GitHub and mod upload to the Workshop
- The [check of the core range](../../design/versioning.md#runtime-checks): a message in the game that names the mod to update when core is outside a feature mod's range
- Core and the agent players mod at `1.0.0` for that release, with the [footer](../../design/versioning.md#bump-rules) that asks for it, and the agent players mod's core range at `core >=1.0 <2`. First check the core API against what the [advisors mod](../phase-8/README.md) needs, because a break after it makes core `2.0.0`

Design: [agents/slot-type/](../../design/agents/slot-type/README.md), [agents/cover-and-spectator.md](../../design/agents/cover-and-spectator.md), [distribution.md](../../design/distribution.md), [versioning.md](../../design/versioning.md), [testing.md](../../design/testing.md#test-matrix).

## Steps

Not broken down yet. When it is, the scope items become steps, and we remove this list.
