// Lint: docs/rules/code/lint.md

import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import globals from "globals";
import tseslint from "typescript-eslint";
import commentRules from "./scripts/comment-rules/src/eslint-rule.mjs";

// The same layout and comment rules for JavaScript and TypeScript.
const stylisticRules = {
	"comment-rules/text-rules": "error",
	"comment-rules/doc-paths": "error",
	"@stylistic/indent": ["error", "tab"],
	"@stylistic/no-trailing-spaces": "error",
	// The code limit is above the longest code line, so only comments fail.
	"@stylistic/max-len": [
		"error",
		{ code: 300, comments: 80, tabWidth: 4 },
	],
	"@stylistic/no-multiple-empty-lines": ["error", { max: 1 }],
	"@stylistic/padding-line-between-statements": [
		"error",
		// A blank line after a run of definitions, but not between them.
		{ blankLine: "always", prev: ["const", "let"], next: "*" },
		{ blankLine: "any", prev: ["const", "let"], next: ["const", "let"] },
		// A blank line before and after each block, such as if, for, and while.
		{ blankLine: "always", prev: "*", next: "block-like" },
		{ blankLine: "always", prev: "block-like", next: "*" },
		// A return alone in its block has nothing before it.
		{ blankLine: "always", prev: "*", next: "return" },
	],
};

// Bridge modules with no imports, which the page bundles beside the views.
const bundledModules = ["unset", "log-levels", "model/run-modes"];

export default [
	{ ignores: [".claude/", "coverage/", "**/build/", "**/dist/"] },

	js.configs.recommended,

	{
		files: ["**/*.{js,mjs}"],
		languageOptions: { globals: globals.node },
		plugins: { "@stylistic": stylistic, "comment-rules": commentRules },
		rules: stylisticRules,
	},

	...tseslint.configs.recommended.map((config) => ({ ...config, files: ["**/*.ts"] })),

	{
		files: ["**/*.ts"],
		languageOptions: {
			globals: globals.node,
			// The promise and no-unsafe-* rules need type information.
			parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
		},
		plugins: { "@stylistic": stylistic, "comment-rules": commentRules },
		rules: {
			...stylisticRules,
			// An unawaited promise fails silently in socket code.
			"@typescript-eslint/no-floating-promises": "error",
			"@typescript-eslint/no-misused-promises": "error",
			"@typescript-eslint/await-thenable": "error",
			"@typescript-eslint/require-await": "error",
			// Data typed any from the socket must get a checked type first.
			"@typescript-eslint/no-unsafe-argument": "error",
			"@typescript-eslint/no-unsafe-assignment": "error",
			"@typescript-eslint/no-unsafe-call": "error",
			"@typescript-eslint/no-unsafe-enum-comparison": "error",
			"@typescript-eslint/no-unsafe-member-access": "error",
			"@typescript-eslint/no-unsafe-return": "error",
			"@typescript-eslint/no-unsafe-unary-minus": "error",
			"@typescript-eslint/only-throw-error": "error",
			"@typescript-eslint/prefer-promise-reject-errors": "error",
		},
	},

	// Page bundle: docs/design/core/bridge-window/README.md#decisions
	{
		files: ["packages/core/app/ui/src/**/*.ts"],
		rules: {
			"@typescript-eslint/no-restricted-imports": ["error", {
				patterns: [
					{ regex: "^node:", message: "The page runs in the webview, which has no Node." },
					{
						// Only files match; gitignore can't re-include a file.
						group: [
							"**/bridge/src/**/*.js",
							"!**/bridge/src/control/views/*.js",
							...bundledModules.map((name) => `!**/bridge/src/${name}.js`),
						],
						allowTypeImports: true,
						message: "Import this bridge module as a type. The page bundles only the views and the modules in bundledModules, so no Node module, yaml, or zod reaches the webview.",
					},
				],
			}],
		},
	},

	// Game client: docs/design/core/bridge/game-client.md#decisions
	{
		files: ["packages/core/bridge/{src,scripts}/**/*.ts"],
		ignores: ["packages/core/bridge/src/{game,tuner}/**"],
		rules: {
			"@typescript-eslint/no-restricted-imports": ["error", {
				patterns: [{
					regex: "(?:^|/)tuner/",
					message: "Reach the game through the game client in src/game/. Only it uses the tuner.",
				}],
			}],
		},
	},

	// The fake game speaks the tuner's frames, so tests may read framing.ts.
	{
		files: ["packages/core/bridge/test/**/*.ts"],
		ignores: ["packages/core/bridge/test/{game,tuner}/**"],
		rules: {
			"@typescript-eslint/no-restricted-imports": ["error", {
				patterns: [{
					regex: "(?:^|/)src/tuner/(?!framing\\.js$)",
					message: "Test through the game client in src/game/. Only its tests and the tuner's use the tuner.",
				}],
			}],
		},
	},

	// Views: docs/design/core/bridge-window/control/views.md
	{
		files: ["packages/core/bridge/src/control/views/**/*.ts"],
		rules: {
			"@typescript-eslint/no-restricted-imports": ["error", {
				patterns: [
					{ regex: "^node:", message: "The page bundles each view, and the webview has no Node." },
					{
						regex: `^\\.\\./(?!\\.\\./(?:${bundledModules.join("|")})\\.js$)`,
						allowTypeImports: true,
						message: "Import this bridge module as a type. The page bundles each view, so a view takes values only from other views and the modules in bundledModules.",
					},
				],
			}],
		},
	},
];
