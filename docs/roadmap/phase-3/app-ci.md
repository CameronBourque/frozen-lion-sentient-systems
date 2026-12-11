# App CI

Check, test, and build the bridge window app in one Windows CI job. Part of [phase 3](README.md).

Clippy, the tests, and the build all compile the app, and compiling needs the page in `ui/dist/` and the Windows sidecar that `npm run app:prepare` writes. So every Rust step runs in one `windows-latest` job after `app:prepare`, and the `lint` job stays free of Rust.

## Tasks

1. **Test layout.** Move the Rust tests out of `src-tauri/src/bridge.rs` into `src-tauri/test/bridge.test.rs`. `test/` mirrors `src/`, as in the bridge, and `bridge.rs` ends with `#[cfg(test)] #[path = "../test/bridge.test.rs"] mod tests;`, so the tests still reach private functions.

   The folder is `test/`, not Cargo's `tests/`, because Cargo builds each file in `tests/` as an integration test crate that sees only a library's public items. Add the layout to [rules/testing.md](../../rules/testing.md). Commit: `test(core): move the app's Rust tests to test/`.
2. **Rust checks.** Add a `check` script to the app package that runs `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, and `cargo test` from `src-tauri/`, so rustup picks the pinned Rust.

   Replace the `bridge-exe` job with an `app` job on `windows-latest`. It runs `npm ci`, `rustup toolchain install` in `src-tauri/`, `npm run app:prepare`, `npm run smoke:exe` on the executable that `app:prepare` built, then the app's `check`, so CI and a local check run the same commands.

   Cache the cargo build with `Swatinem/rust-cache` on `src-tauri/`, and save it only on `main`. Describe both in [rules/testing.md](../../rules/testing.md). Rename `bridge-exe` to `app` in [findings/build-tooling.md](../../findings/build-tooling.md) and the [bridge README](../../../packages/core/bridge/README.md). Commit: `ci: check the bridge window app's Rust code`.
3. **Windows build.** Add `cargo build --release` to the `app` job. `cargo test` already builds the debug app, so only the release build adds the LTO profile and the Windows subsystem that ship. Commit: `ci: build the bridge window app`.
4. **Rust rules.** Add [rules/code/rust.md](../../rules/code/rust.md): the pinned toolchain, rustfmt's defaults, clippy with `-D warnings`, and `npm run check --workspace packages/core/app` before a pull request that changes the app.

   Add the Rust boundary to [rules/code/architecture.md](../../rules/code/architecture.md), give `.rs` files 4-space indents in `.editorconfig`, and name the script in `AGENTS.md`'s checks. Commit: `docs: add the Rust code rules`.

## Done when

- CI passes on the pull request, and the `bridge-exe` job is gone.
- On a branch, a clippy warning fails the `app` job, and so does a failing Rust test.
- A run on `main` saves the cargo cache, and the next pull request's `app` job restores it.

## Record

- [rules/testing.md](../../rules/testing.md): the Rust test layout, and the `app` job with its cache.
- [rules/code/rust.md](../../rules/code/rust.md): the Rust rules.
- [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md#build-and-release) already has the `app` job, the test layout, and their decisions. Fix it where the work turns out different.
