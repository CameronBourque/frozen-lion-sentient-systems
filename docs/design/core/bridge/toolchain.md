# Toolchain

How the bridge is built, checked, and released, and the workflow that keeps its tool reference current. Part of the [bridge](README.md).

The TypeScript setup is in [rules/code/typescript.md](../../../rules/code/typescript.md), and [findings/build-tooling.md](../../../findings/build-tooling.md) tracks the executable build.

- **Tool reference.** `npm run tool-reference` runs `packages/core/bridge/scripts/tool-reference.ts`, which generates `docs/reference/tools.md` from the MCP tool schemas. The `pull_request` workflow `.github/workflows/tool-reference.yml` keeps it current.

  The first job checks out the PR's head commit, installs packages, runs the script, and uploads the file as an artifact, with no app token.

  The second job commits the file to the PR branch with the release app token, through the contents API, and only when the file changed. It never checks out the PR or runs `npm`. Dependabot PRs and fork PRs skip it, because their workflows can't read repository secrets.

## Decisions

| Decision | Reason |
| --- | --- |
| Generate the tool reference from the tool schemas, and commit it | Each tool fact has one home, in the code. The model reads the same descriptions, so one text serves both. A tool change shows as a doc diff in its pull request |
| Regenerate the tool reference in a two-job `pull_request` workflow that pushes with the release app token | PR code never runs where the token is. An app token's push re-runs the required checks, and the release app can write. Separate jobs leave room for later jobs with other dependencies |
| Node 26 for development, CI, and the executable | The executable ships with the Node version that builds it, so that version must be a supported LTS release. Node 26 is the LTS release with the longest support, and it builds the executable with `node --build-sea` |
| The bridge is an npm workspace of the root package | One lockfile and one `npm ci`, so CI's tests can import the bridge's packages. The bridge and `typescript-eslint` share one TypeScript |
| `tsx` runs TypeScript in development | It allows enums and other TypeScript features that Node's built-in type stripping can't run, which keeps code organized |
| `tsc` only type-checks, as its own CI job | `tsx`, Vitest, and esbuild don't check types. Nothing uses compiled output, because esbuild bundles the release from `src/` |
| ES modules, with no namespaces | Modules are standard JavaScript, fit one file per concern, show each file's dependencies, and let esbuild drop unused code |
| typescript-eslint `recommended`, plus the promise, `no-unsafe-*`, and error rules | An unawaited promise fails silently in socket code. Data typed `any` from the socket must get a checked type before code uses it |
| Node SEA builds the executable | It runs on the same Node as development and tests. Bun would ship a second runtime, so a bug could appear only in the release |
| Build the executable on a `windows-latest` runner, as a one-entry matrix | The build machine matches the target. A later platform is one more matrix entry |
