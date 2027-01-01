# Phase 4: DLL steps

The done steps of [phase 4](../README.md) that test and build a DLL of our own, for what Lua can't fix.

## DLL loader test

Pull request: docs: test a DLL loader of our own.

It found that a mod can make the game load a DLL of our own in place of its gameplay DLL, and that the DLL can hook the game's functions.

- **Loading.** The DLL passes every call to the game's real one. The game played, saved, and loaded on it, and nothing goes in the game's folder.
- **One hook.** A hook logged each diplomacy request an AI made, and all 17 matched the game's own log.
- **Why a request stops a local game's round.** The game's code sends a notification and closes the session only when a check on its configuration is true. In a local game, it leaves the session open.
- **Failures.** With one byte that doesn't match, the DLL hooks nothing and the game plays on. When another mod changes the DLL's name first, ours doesn't load, and the core mod can read which mod took its place.

Where the results live:

- How the DLL loads, and when it doesn't, is in [findings/dll/loading.md](../../../findings/dll/loading.md).
- The hook and the game's request functions are in [findings/dll/ai-requests/hook.md](../../../findings/dll/ai-requests/hook.md).

## Request hook test

Pull request: docs: test a hook on AI requests.

It found that hooks in our DLL let a local game's round go on after an AI's request to an agent, keep each request for the agent's turn, and deliver deals between human players.

- **The round goes on.** Each AI request to an agent became a notification, and an unanswered deal didn't hold a turn. Requests to you still open on your screen.
- **Waiting costs nothing.** Over 26 turns, no opinion change named an ignored request. Settling, spying, and converting warnings weren't tested.
- **The DLL keeps requests.** Two more hooks keep a request that the game would replace with one of another type, or refuse because a session is open. A newer request of the same type still replaces the older one.
- **The agent answers on its own turn.** It opened its notifications and answered them with the actions it has, also after a reload.
- **Deals between human players arrive.** Deals sent the normal way waited for their receivers, between you and an agent and between two agents. When two cross, the newer one hides the older one. A peace offer wasn't tested.

Where the results live:

- AI requests are in [findings/dll/ai-requests/](../../../findings/dll/ai-requests/README.md).
- Deals between human players are in [findings/dll/human-deals.md](../../../findings/dll/human-deals.md).
- What the core mod does with them is in [design/agents/deals-and-wars.md](../../../design/agents/deals-and-wars.md).

## DLL compatibility test

Pull request: docs: test our DLL beside other DLL mods.

It found that our hooks work beside DeDesync and beside a Civ6DllLoader plugin, and that the core mod can tell when they aren't on.

- **Beside another mod's DLL.** Ours takes the `GameCores` row, loads the DLL that was in it, and adds its hooks last. Four rounds with DeDesync went on, with a save and a load.
- **Under Civ6DllLoader.** The same hooks run as a plugin when the loader ignores the row. Three rounds beside Civ6 Performance (Full) went on. With the loader's gameplay plugins off, our DLL loaded through the row.
- **Two limits.** The loader lets one plugin hook a function, so ours can't work beside one that hooks the same function first, such as civ6-block-ai-diplomacy. A hook that another mod adds after ours can stop the round.
- **The core mod can tell.** One Lua call says whether our hooks are on. The row names the mod whose DLL took our place, but Lua can't name a plugin that blocked ours.
- **Not tested.** Community Extension is broken on this build. The other mods that change the row weren't run beside ours.

Where the results live:

- How our DLL loads another mod's is in [findings/dll/chaining.md](../../../findings/dll/chaining.md).
- Our hooks as a plugin are in [findings/dll/loader-plugin.md](../../../findings/dll/loader-plugin.md).
- How the core mod sees our hooks is in [findings/dll/status.md](../../../findings/dll/status.md).
- Each mod, and hooks on the same functions, are in [findings/dll/other-mods.md](../../../findings/dll/other-mods.md).

## DLL build

Pull request: feat(agents): build a DLL of the mod's own.

`npm run build:dll` builds a DLL that passes every call on to the game's own. It hooks nothing, and the game doesn't load it yet.

The checks ran on Windows on 2026-12-31.

- **A missing DLL.** In a running game, SQL that names a missing DLL stopped each game that uses the mod. With the SQL missing too, the game played on its own DLL. So the build is to write the SQL together with the DLL, in the [DLL load](#dll-load).
- **The exports.** All 157 have the names and ordinals of the installed game's DLL.
- **The tests.** They passed for the builds of MSVC and of MinGW-w64, beside a small DLL that stands in for the game's. Three deliberate mistakes, tried with MSVC, each failed the test meant for them.
- **CI.** The `dll` job builds on Windows, macOS, and Linux, and runs the tests on Windows for both compilers. It first runs on this step's pull request.
- **Not tested.** This DLL in the game, which is the next step, and a build on a macOS or Linux machine other than CI's.

Where the results live:

- What the DLL does, how it is built, and why are in [design/agents/dll/build.md](../../../design/agents/dll/build.md).
- The missing DLL is in [findings/dll/loading.md](../../../findings/dll/loading.md#when-the-dll-cant-work).
- What each system needs, and the rules for the code, are in [rules/code/cpp.md](../../../rules/code/cpp.md). The tests are in [rules/testing.md](../../../rules/testing.md#tests-and-coverage).
- What macOS and Linux players need first is in [tech-debt/macos-linux-releases.md](../../../tech-debt/macos-linux-releases.md).

## DLL load

Pull request: feat(agents): load a DLL of the mod's own.

The game loads our DLL in every Gathering Storm game with the mod on, and our DLL loads the DLL that another mod named. It still hooks nothing.

The checks ran in a running game on Windows on 2026-12-31, on DirectX 11 and 12.

- **Alone.** New games ran on our DLL with DirectX 11, and so did a load of its own save. With DirectX 12, only the test DLL ran alone.
- **Beside DeDesync.** New games and loads ran with both DLLs, and DeDesync's changes were in the game's code.
- **Starts from the menus.** **Create Game**, **Play Now**, and loads from the main menu and the pause menu each gave our DLL a fresh database to read. The test DLL showed this.
- **No build, or a failed one.** The game played on its own DLL. A build with the DLL locked failed, and left no SQL.
- **Not tested.** Another published mod's DLL than DeDesync's, and a game with agents beside it.

Where the results live:

- How the game loads the DLL, and why, is in [design/agents/dll/loading.md](../../../design/agents/dll/loading.md#the-way-in).
- The starts and DeDesync are in [findings/dll/chaining.md](../../../findings/dll/chaining.md#results). Our DLL alone is in [loading.md](../../../findings/dll/loading.md#results).

## Diplomacy DLL

Pull request: feat: send an agent's denouncements at once.

An agent denounces any player during your turn, with no switch, through two hooks in the DLL that the game loads. The DLL checks the game's code first, and hooks nothing when it differs.

The checks ran in a running game on Windows on 2026-12-31, on DirectX 11. Scripts called the denounce tool's function, so no model played.

- **Hooks on.** In a hosted game, a local game, and beside DeDesync, denouncements of an AI, another agent, and you each took under 50 ms. Each cost 25 grievances, and no leader screen opened.
- **Hooks off.** With one wrong hash, and beside Civ6 Performance (Full), the ones of the AI and the other agent went out at the agents' switches.
- **No plugin.** Our hooks don't run under Civ6DllLoader, because a plugin of ours would shut out DeDesync.
- **Not tested.** DirectX 12, a late game, a game with a real agent, and a plugin beside DeDesync.

Where the results live:

- What the DLL does, how it loads, and why there are two are in [design/agents/dll/](../../../design/agents/dll/README.md).
- When a denouncement goes out is in [denounce.md](../../../design/core/mod/actions/denounce.md#when-it-goes-out) and [held-requests.md](../../../design/architecture/held-requests.md).
- The game's functions and each run are in [denouncements.md](../../../findings/actions/diplomacy/denouncements.md#results).
- Why there is no plugin is in [loader-plugin.md](../../../findings/dll/loader-plugin.md#a-plugin-shuts-out-the-row).

## AI requests in the DLL

Pull request: feat(agents): let a local round go on after an AI's request.

A second DLL, the local game DLL, loaded only when Lua asked. It turned an AI's request to an agent into a notification, so a local game's round went on, and kept the requests that the game would replace or refuse.

That DLL is gone, because a local game now [takes a hosted game's mode](../../../findings/tuner/local-game-mode.md).

The checks ran in a running game on Windows on 2026-12-31, on DirectX 11, from a save on turn 96. Scripts played the seats and asked for the DLL, so no model played.

- **Rounds.** Eight rounds ran with no stop in each of two games with the hooks that keep requests, and one of those had them all. Each request to an agent had its notification, unless it opened on the agent's own turn.
- **One stop, not explained.** In another game, without the hooks for refused requests, your turn 101 never began on the screen.
- **Refused requests.** With a test switch that made the game refuse them, held requests went out once the session closed.
- **One wrong hash.** The DLL hooked nothing, an agent's denouncements went out at once, and two turns with no agents played on.
- **No DLL.** With its file gone, the denouncements went out at once too.
- **Not tested.** A demand from an AI, DirectX 12, other DLL mods beside these hooks, and a game with a real agent.

Where the results live:

- The rounds, and the DLL with its hooks out, are in [hook.md](../../../findings/dll/ai-requests/hook.md#results).
- The kept requests and the stop on turn 101 are in [keeping.md](../../../findings/dll/ai-requests/keeping.md#results).

## Deals in the DLL

Pull request: feat(agents): deliver deals between human seats in a local game.

One more hook in the local game DLL delivered what two human seats send each other, so deals and peace offers waited for their receivers as in a hosted game. That DLL is gone too.

The checks ran in a running game on Windows on 2026-12-31, on DirectX 11, from a save on turn 96. Scripts played the seats, so no model played.

- **Deals.** Six arrived, in each direction between you and two agents. Three of them were answered after a load.
- **Peace.** Six offers arrived, and three were answered after a load. Accepting ended the war, and refusing left it on.
- **Your war and denouncement.** Each reached the agent as a notification.
- **Not tested.** A click on the notification of an agent's deal, DirectX 12, and a game with a real agent.

Where the results live: [human-deals.md](../../../findings/dll/human-deals.md#results) and [deals-and-wars.md](../../../design/agents/deals-and-wars.md).
