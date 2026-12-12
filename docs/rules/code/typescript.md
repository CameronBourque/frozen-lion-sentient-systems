# TypeScript

The TypeScript setup of the bridge and the bridge window's page. Why each choice was made is in [design/core/bridge/toolchain.md](../../design/core/bridge/toolchain.md#decisions). Part of the [code rules](README.md).

- **Node 26.** `.nvmrc` and the `engines` fields set it, and the bridge executable ships with it. Node 26 is an LTS release, supported until 2029-04-30. Move the repo to the next LTS release before then, so the executable never ships a runtime without security fixes.
- **`tsx` runs TypeScript in development.** TypeScript features that need more than removing types, such as enums, are allowed.
- **Pass a script's arguments after `--`.** Write `npm run state -- 1` in docs and comments. In PowerShell, write the `--` as `'--'`: `npm run state '--' 1`.

  On Windows, `npm` in PowerShell is the script `npm.ps1`, and PowerShell drops a bare `--` before it calls a script. npm then reads the arguments as its own settings, and the script never gets them. cmd keeps the quotes, so it needs the bare `--`.

  A root script that runs a workspace script that reads arguments ends with `--`, such as `npm run state --workspace packages/core/bridge --`. Without it, the inner `npm run` reads the arguments as its own settings, and a person has to type the `--` twice.
- **`tsc` only type-checks.** `npm run typecheck` runs it with `noEmit`, as its own CI job. esbuild bundles the release, so nothing uses compiled output.
- **TypeScript 6 loads no `@types` packages by default.** The bridge `tsconfig.json` lists `"types": ["node"]`. Add a package there when its types are needed.
- **The page has its own `tsconfig.json`.** `packages/core/app/ui/tsconfig.json` adds the DOM lib, and the app's `npm run typecheck` checks `ui/src/` and `ui/test/` with it.

  It lists `"types": ["node"]` too, because the bridge types that the page imports pull in its dependencies' types, which name Node's. Lint keeps Node out of the page's code instead, as [lint.md](lint.md) says.
- **ES modules, with no namespaces.** Group code by file, and import what each file needs. `declare namespace` in a `.d.ts` file is still allowed, to describe a library's types.
- **Lint rules.** `.ts` files use typescript-eslint's `recommended` rules, plus these rules that need type information:
  - promises: `no-floating-promises`, `no-misused-promises`, `await-thenable`, and `require-await`,
  - values typed `any`: `no-unsafe-argument`, `no-unsafe-assignment`, `no-unsafe-call`, `no-unsafe-enum-comparison`, `no-unsafe-member-access`, `no-unsafe-return`, and `no-unsafe-unary-minus`,
  - errors: `only-throw-error` and `prefer-promise-reject-errors`.
