# Rust

The bridge window app's Rust setup, in `packages/core/app/src-tauri/`. Why the app has Rust at all is in [design/core/bridge-window/README.md](../../design/core/bridge-window/README.md#decisions). Part of the [code rules](README.md).

- **Rust 1.100, edition 2024.** `rust-toolchain.toml` pins the toolchain with rustfmt and clippy, and `Cargo.toml`'s `rust-version` matches it. Change both in one commit. `Cargo.lock` pins the crates, and git tracks it.
- **Run Cargo from `src-tauri/`.** rustup picks the toolchain from the folder you run in, so `--manifest-path` from another folder uses the wrong Rust. To install the pinned Rust, run `rustup toolchain install` there.
- **rustfmt with its defaults.** The app has no `rustfmt.toml`. `.editorconfig` indents `.rs` files with 4 spaces, as rustfmt does, and the rest of the repo with tabs.
- **Clippy with `--all-targets -D warnings`.** Every warning fails, in the tests too. To allow a lint, put `#[expect(clippy::<lint>, reason = "<why>")]` on the one item that needs it. `expect` fails once the lint stops firing, so a stale allow doesn't stay. Don't use `#[allow]`.
- **Errors.** A failure the app can go on from prints a line with `say!` that says what happens instead, and the app goes on. `?` returns a failure that stops the app's setup.

  `say!`, in `src/main.rs`, writes to stderr as `eprintln!` does, and drops a write that fails. Don't use `eprintln!`: under `tauri dev`, Ctrl+C ends the Tauri CLI that reads the app's stderr, and `eprintln!` then panics and stops the task it runs in.

  `unwrap` and `expect` only stop on a bug, such as a poisoned lock. Drop a result with `let _ =` only when its failure needs no line, such as focusing a window.
- **Comments and blank lines.** The [comment rules](comments.md) apply, and lint checks them, as [lint.md](lint.md) says. So do the blank lines that ESLint checks in TypeScript, such as one before `return`. No lint reads Rust's blank lines, so review checks them.
- **Tests.** [testing.md](../testing.md) says where the Rust tests go and how they load.
- **Check before a pull request.** To check a change to the app, run `npm run app:prepare --workspace packages/core/app` once, then `npm run check --workspace packages/core/app`. It runs rustfmt, clippy, and the tests, as the CI `app` job does.
