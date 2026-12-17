// Tests: docs/design/core/bridge-window/control/README.md#calls

import { expect, test } from "vitest";
import { COMMANDS, type CommandName } from "../../../src/control/commands/list.js";
import { CHOICE, fakeParts } from "../fake-parts.js";

const CASES: [CommandName, object, string, string, unknown[]][] = [
	["connect", { kind: "mcp" }, "connection", "connect", ["mcp"]],
	["main-menu", {}, "connection", "toMainMenu", []],
	["start", {}, "runs", "start", []],
	["stop", { reason: "x was pressed" }, "runs", "stop", ["x was pressed"]],
	["pause", {}, "runs", "pause", []],
	["resume", {}, "runs", "resume", []],
	["limits", { turnsPerSession: 3 }, "limits", "setLimits", [{ turnsPerSession: 3 }, { save: false }]],
	["limits", { turnsPerSession: 3, save: true }, "limits", "setLimits", [{ turnsPerSession: 3 }, { save: true }]],
	["use-config-value", { name: "costPerSession" }, "limits", "useConfigValue", ["costPerSession"]],
	["setup", CHOICE, "setup", "applySetup", [CHOICE, { save: false }]],
	["setup", { ...CHOICE, save: true }, "setup", "applySetup", [CHOICE, { save: true }]],
	["api-key", { provider: "openai", key: "sk-test" }, "setup", "setApiKey", ["openai", "sk-test"]],
	["sign-in", { provider: "openai" }, "signIn", "signIn", ["openai"]],
	["keep-sign-in", { keep: true }, "signIn", "setKeepSignIn", [true]],
	["quit", { reason: "q was pressed" }, "runs", "quit", ["q was pressed"]],
];

const runOf = (name: CommandName) => COMMANDS.find((declared) => declared.name === name)?.run as (parts: unknown, input: object) => unknown;

test.each(CASES)("%s with %j calls its part's %s.%s", async (name, input, part, call, args) => {
	const parts = fakeParts();

	await runOf(name)(parts, input);

	expect(parts[part][call]).toHaveBeenCalledWith(...args);
});

test("every command has a case", () => {
	expect(new Set(CASES.map(([name]) => name))).toEqual(new Set(COMMANDS.map(({ name }) => name)));
});

test.each(["start", "stop", "quit", "sign-in"] as const)("%s replies before it ends, with done", async (name) => {
	const reply = await runOf(name)(fakeParts(), { reason: "x was pressed", provider: "openai" }) as { ok: boolean; done: Promise<unknown> };

	expect(reply.ok).toBe(true);
	await expect(reply.done).resolves.not.toThrow();
});

test.each(["pause", "resume", "keep-sign-in"] as const)("%s replies once it is done", async (name) => {
	expect(await runOf(name)(fakeParts(), { keep: true })).toEqual({ ok: true });
});
