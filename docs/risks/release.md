# Release risks

What could keep a player from installing the bridge, running it, or paying for it. See the [risks index](README.md).

- **Antivirus tools flag the unsigned executable.** Impact: The bridge executable and the installer ship unsigned. Microsoft Edge flags the installer's download and offers **Delete** first. SmartScreen then blocks it with "Unknown publisher", and **Run anyway** shows only after **More info**.

  A nontechnical user may stop at either warning. Fallback or mitigation: Sign the code before [phase 5](../roadmap/phase-5/README.md), whose gate has a nontechnical user install the app. Tracked in: [build-tooling.md](../findings/build-tooling.md#what-we-know-now), [installer.md](../findings/tauri-window/installer.md#what-we-know-now).
- **macOS and Linux builds are untested.** Impact: They decide which platforms ship.

  Fallback or mitigation: Ship Windows only until each platform passes the phase 0 gate on a real machine. macOS also needs signing and notarization, or Gatekeeper blocks the download. Tracked in: [distribution.md](../design/distribution.md), [tuner/setup.md](../findings/tuner/setup.md), question 1, [tech-debt/macos-linux-releases.md](../tech-debt/macos-linux-releases.md).
- **The bridge window takes memory beside the game.** Impact: With a game loaded, the window, its WebView2 processes, and the bridge took 207.3 MB private on 2026-12-19, and WebView2 was 100.4 MB of it. A player with little free memory may see the game slow.

  The game held its 60 fps cap in every state, but a cost that leaves it above the cap doesn't show. Fallback or mitigation: Closing the window to the tray ends every WebView2 process, which left 107.1 MB, almost all of it the bridge. The full-screen console runs with no WebView2.

  Tracked in: [with-the-game.md](../findings/tauri-window/with-the-game.md#what-we-know-now), [window.md](../findings/tauri-window/window.md), question 1.
- **Plan sign-in depends on each provider's terms.** Impact: A provider can change or end plan access for apps like the bridge, and Anthropic hasn't approved Claude plan login.

  xAI publishes no way for an app it hasn't announced to use its plan sign-in. Fallback or mitigation: API keys work for every provider.

  The Claude agent SDK mode stays behind a flag until Anthropic approves. xAI's plan sign-in gets a step only once xAI answers. Tracked in: [plan-access/anthropic.md](../findings/plan-access/anthropic.md), [plan-access/xai.md](../findings/plan-access/xai.md), [run-modes/anthropic-agent-sdk-runner.md](../design/core/run-modes/anthropic-agent-sdk-runner.md).
- **The Agent SDK's Claude Code binary is large.** Impact: The SDK installs a native binary of about 385 MB on Windows, too big to embed in the bridge executable.

  Fallback or mitigation: Point `pathToClaudeCodeExecutable` at the user's installed Claude Code, or ship the binary beside the executable. Decide before the Agent SDK mode ships. Tracked in: [run-modes/anthropic-agent-sdk-runner.md](../design/core/run-modes/anthropic-agent-sdk-runner.md).
- **Cost per game.** Impact: Users pay their own API bills. The MVP gate run spent 118,716,137 tokens over 199 turns, about 597,000 a turn with 87% read from the cache.

  On a ChatGPT Plus plan that cost nothing, but 5 of its 6 starts ended at the plan's usage limits, and the game used more than a week's usage. An API price per game needs a run with an API key.

  Fallback or mitigation: Publish the measured costs. Spending limits per turn and per run stop the agent, as [turn-loop/stopping.md](../design/agents/turn-loop/stopping.md) describes. Trimming the state cuts the tokens per turn. Tracked in: [distribution.md](../design/distribution.md#decisions), [mvp-gate/](../findings/agent-runs/mvp-gate/README.md#the-game).
