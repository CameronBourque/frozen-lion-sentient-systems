# App CI

Check and build the bridge window app in CI. Part of [phase 3](README.md).

## Tasks

1. **Rust checks.** Add `cargo fmt --check` and `cargo clippy -- -D warnings` to the `lint` job. Commit: `ci: check the bridge window app's Rust code`.
2. **Windows build.** Add a `windows-latest` job that runs `npm run app:prepare` and then `cargo build`, because the build needs the sidecar and the page in place. Commit: `ci: build the bridge window app`.
3. **Rust rules.** Add a Rust section to [rules/code.md](../../rules/code.md). Commit: `docs: add the Rust code rules`.

## Done when

CI passes on the pull request, and a clippy warning added on a branch fails the `lint` job.

## Record

Nothing new. The rules file holds the Rust rules.
