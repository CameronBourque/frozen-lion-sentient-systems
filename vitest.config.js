import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// .claude/ holds other sessions' worktrees, with their own test copies.
		exclude: [...configDefaults.exclude, ".claude/**"],
		coverage: {
			provider: "v8",
			include: ["scripts/**/src/**/*.mjs", "packages/**/src/**/*.{ts,mjs}"],
			// Each exception needs a reason.
			exclude: [
				// Only names files; the logic is in tested files.
				"scripts/check-docs/src/index.mjs",
				// Only reads the registry and prints.
				"scripts/link-mod/src/index.mjs",
				// Only empties a folder and makes its subfolders.
				"scripts/clean-lua-fixtures/src/index.mjs",
				// Only names files; the logic is in tested files.
				"scripts/dash-comments/src/index.mjs",
				// Only names files; the logic is in tested files.
				"scripts/lua-patterns/src/index.mjs",
				// Only names files; the logic is in tested files.
				"scripts/hash-comments/src/index.mjs",
				// Only names files; the logic is in tested files.
				"scripts/slash-comments/src/index.mjs",
				// Only names files; the logic is in tested files.
				"scripts/test-only-exports/src/index.mjs",
				// Only runs busted and luacov; the logic is in summary.mjs.
				"scripts/lua-coverage/src/index.mjs",
				// Only starts the bridge; its logic goes in the other files.
				"packages/core/bridge/src/main.ts",
				// Only starts the page, which the tests have no Tauri for.
				"packages/core/app/ui/src/main.ts",
			],
			// The log, the CI job summary, and the HTML artifact.
			reporter: ["text", ["text", { file: "coverage.txt" }], ["text-summary", { file: "coverage-summary.txt" }], "html"],
			thresholds: { statements: 98, branches: 98, functions: 98, lines: 98 },
		},
	},
});
