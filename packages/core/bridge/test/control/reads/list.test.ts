// Tests: docs/design/core/bridge-window/control/README.md#reads

import { expect, test } from "vitest";
import { READS, type ReadName } from "../../../src/control/reads/list.js";
import { CHOICE, fakeParts } from "../fake-parts.js";

const CASES: [ReadName, object, string, unknown[], unknown][] = [
	["setup-options", {}, "setupOptions", [], []],
	["sign-in-options", { mode: "agent-sdk", provider: "anthropic" }, "signInOptions", [{ mode: "agent-sdk", provider: "anthropic" }], []],
	["keep-sign-in", {}, "keepSignIn", [], { keep: true }],
	["saved-setup", {}, "savedSetup", [], CHOICE],
	["api-key", { provider: "openai" }, "apiKey", ["openai"], { key: "sk-test" }],
	["models", { mode: "api-key", provider: "openai", signIn: "plan" }, "modelOptions", [{ mode: "api-key", provider: "openai", signIn: "plan" }], { ok: false, error: "offline", warnings: [] }],
];

const runOf = (name: ReadName) => READS.find((declared) => declared.name === name)?.run as (parts: unknown, input: object) => unknown;

test.each(CASES)("%s with %j calls its part's %s and answers with it", async (name, input, call, args, answer) => {
	const parts = fakeParts();
	const part = name === "keep-sign-in" ? parts.signIn : parts.setup;

	expect(await runOf(name)(parts, input)).toEqual(answer);
	expect((part as unknown as Record<string, unknown>)[call]).toHaveBeenCalledWith(...args);
});

test("every read has a case", () => {
	expect(new Set(CASES.map(([name]) => name))).toEqual(new Set(READS.map(({ name }) => name)));
});
