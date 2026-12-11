import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// .claude/ holds other sessions' worktrees, which have their own copies
		// of the tests.
		exclude: [...configDefaults.exclude, ".claude/**"],
		coverage: {
			provider: "v8",
			include: ["scripts/**/src/**/*.mjs", "packages/**/src/**/*.{ts,mjs}"],
			// Each exception needs a reason.
			exclude: [
				// Only names its files and calls run.mjs and repo-files.mjs,
				// which the tests cover.
				"scripts/check-docs/src/index.mjs",
				// Only reads the registry and prints. Its logic is in
				// documents.mjs and link.mjs, which the tests cover.
				"scripts/link-mod/src/index.mjs",
				// Only empties a folder and makes its subfolders. Nothing in it
				// needs a test.
				"scripts/clean-lua-fixtures/src/index.mjs",
				// Only names its files and calls check.mjs and repo-files.mjs,
				// which the tests cover.
				"scripts/lua-comments/src/index.mjs",
				// Only names its files and calls check.mjs and repo-files.mjs,
				// which the tests cover.
				"scripts/lua-patterns/src/index.mjs",
				// Only names its files and calls check.mjs and repo-files.mjs,
				// which the tests cover.
				"scripts/yml-comments/src/index.mjs",
				// Only names its files and calls check.mjs and repo-files.mjs,
				// which the tests cover.
				"scripts/test-only-exports/src/index.mjs",
				// Only runs busted and luacov and reads the report. Its logic
				// is in summary.mjs, which the tests cover.
				"scripts/lua-coverage/src/index.mjs",
				// Only starts the bridge. Its logic goes in the other files,
				// which the tests cover.
				"packages/core/bridge/src/main.ts",
				// Only starts the page in the webview, which the tests have
				// no Tauri for. Its logic goes in the other files.
				"packages/core/app/ui/src/main.ts",
			],
			// The table in the log, the same text as files for the CI job
			// summary, and HTML for the report artifact.
			reporter: ["text", ["text", { file: "coverage.txt" }], ["text-summary", { file: "coverage-summary.txt" }], "html"],
			thresholds: { statements: 98, branches: 98, functions: 98, lines: 98 },
		},
	},
});
