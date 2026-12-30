# Wars and peace from an agent

Let an agent choose the kind of war it declares, let it denounce a player, and tell it when a held request fails. Part of [phase 4](README.md).

The design is in [deals-and-wars.md](../../design/agents/deals-and-wars.md#what-agents-send). Friendships, alliances, and other deals from an agent come with [phase 6](../phase-6/README.md).

## Tasks

1. **Kinds of war.** Record the test of `DeclareWarOn`, called from the UI state through core's gameplay script: when each war begins, and its grievances.

   Then test the kinds not tried yet: colonial, reconquest, protectorate, retribution, and ideological. Check that the wars hold on the next turn. Commit: `docs: test each kind of war with no session`.
2. **City-state wars.** Test the same call on a city-state, with and without a suzerain. Compare the start, the grievances, and the notification with the player operation that `SentientSystems_DeclareWar` sends now. Commit: `docs: test wars on city-states with no session`.
3. **Denouncements.** Look for a way to denounce with no session, as a `DENOUNCE` session acts only for the local player. Try the game's other Lua calls first, then a call from a DLL.

   Also check that a held denouncement goes out at the agent's switch and leaves no leader screen open. Commit: `docs: test a denouncement with no session`.
4. **Failures.** When a held request fails its second check, add the reason to the agent's events for its next turn, in place of the agent players mod's log line. Commit: `feat(core): report a held request that failed`.
5. **Wars in the state.** For each met player, list the kinds of war that the game allows now, each with [the grievances it would cost](../../findings/actions/diplomacy/kinds-of-war.md#grievances), and the turn on which each side denounced the other. Show all of it for a human player and an agent too.

   A deal that waits between the two blocks every war and denouncement. So say that it waits, and which of the two has to answer it. Commit: `feat(core): show the wars an agent can declare`.
6. **War action.** Add a required `type` to `declare_war`, and send every war through core's gameplay script, on a city-state too. A city-state takes a surprise war only.

   `DeclareWarOn` doesn't check the game's rules, and adds grievances for a war that is already on. So check both first, and return the game's reasons.

   Every refusal says what is missing. When [the game gives no reason](../../findings/actions/diplomacy/kinds-of-war.md#refusals-with-no-reason), name each of these that applies:

   - The civic that the kind of war needs.
   - The deal that waits between the two, who has to answer it, and that the war is possible after the answer. An agent beside you answers it at its switch.
   - The [ban](../../findings/actions/diplomacy/kinds-of-war.md#bans-on-a-kind-of-war), read from the modifiers in the game, so that it covers Canada and any civ of another mod.

   If none applies, say that the game refuses this kind of war for a reason it doesn't give. Check a ban in a game with Canada. Commit: `feat(core): let agents choose the kind of war`.
7. **Denounce action.** Add a `denounce` tool, with the Lua call that task 3 found or as a held request. Commit: `feat(core): let agents denounce a player`.
8. **Notifications.** The [player names](done/beside-you.md#player-names) put the agent's name in [the war notification](../../findings/tuner/player-names.md#results). Check the ones for a denouncement and a peace offer too, and record all of them. Commit: `docs: check the notifications of an agent's wars and peace`.

## If a denouncement needs a DLL

Give it a DLL of its own, for denouncements and any later diplomacy action that only a DLL can send. Keep it apart from [the local game's DLL](../../design/agents/dll.md), with its own build, hooks, and status, so that each one works without the other.

- **On in every game.** It loads and works in each game with the mod on, hosted or local. The local game's hooks stay off until [a local game with agents](../../design/agents/dll.md#when-it-acts) turns them on.
- **Its own step.** Add a step for it after the [DLL build](dll-build.md). This step ends with the held denouncement, which stays as the fallback when the DLL can't load, such as after a game update.
- **Both in one game.** The `GameCores` row names one DLL. The local game's DLL loads in every game too, with its hooks off. So test the two together in a hosted game and a local one, as [chaining.md](../../findings/dll/chaining.md) does with another mod's DLL, and as [plugins](../../findings/dll/loader-plugin.md) of Civ6DllLoader.

## Done when

During your turn, an agent declares a formal war on a player whom it denounced at least 5 turns before, and attacks that player in the same turn. The target gets the grievances of a formal war.

A kind of war that the game doesn't allow returns what is missing, and no war begins. That holds for a missing civic, a deal that waits, and a surprise war on Canada.

The agent also declares war on you, denounces you, and later offers you peace. Each notification names the agent, and a click on the peace offer opens a leader screen that you can answer. A peace that is no longer allowed shows in the agent's events.

## Record

- [findings/actions/diplomacy/](../../findings/actions/diplomacy/README.md): the kinds of war in [kinds-of-war.md](../../findings/actions/diplomacy/kinds-of-war.md), and a new finding for the denouncement.
- [design/core/mod/actions/deals.md](../../design/core/mod/actions/deals.md#declare-war): the war and denounce actions, and their decisions.
- [design/agents/deals-and-wars.md](../../design/agents/deals-and-wars.md#what-agents-send): denouncements, and the notifications as built.
- [design/core/mod/state.md](../../design/core/mod/state.md): the new event, the kinds of war, and the denouncements.
