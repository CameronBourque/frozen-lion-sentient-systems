// Tests for control/sign-in.ts where npm run ask reaches it directly. The
// control layer's own sign-in is tested in runs.test.ts.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, vi } from "vitest";
import { keepPlanSignIn, signInToPlan } from "../../src/control/sign-in.js";
import { configWithKeys, realProviders } from "../model/fake-providers.js";

test("refuses a provider with no plan to sign in to, logging nothing", async () => {
	const warn = vi.fn();

	expect(await signInToPlan({ providers: realProviders(), logger: { warn } }, "google")).toEqual({ ok: false, errors: ["google has no plan to sign in to"] });
	expect(warn).not.toHaveBeenCalled();
});

test("sets keep on every plan, and none on a provider with no plan", () => {
	const keeps: string[] = [];
	const providers = realProviders().map((provider) => ({
		...provider,
		modes: Object.fromEntries(Object.entries(provider.modes).map(([name, mode]) => [name, mode.signIn === undefined ? mode : { ...mode, signIn: { ...mode.signIn, setKeep: (keep: boolean) => keeps.push(`${provider.name} ${keep}`) } }])),
	}));
	const folder = fs.mkdtempSync(path.join(os.tmpdir(), "keep-"));
	const context = { config: configWithKeys({}), path: path.join(folder, "config.yaml"), providers, logger: { warn: vi.fn() } };

	fs.writeFileSync(context.path, "keepPlanSignIn: \"\"\n");
	keepPlanSignIn(context, true);
	expect(keeps).toEqual(["openai true"]);
	expect(context.config.keepPlanSignIn).toBe(true);
	expect(fs.readFileSync(context.path, "utf8")).toBe("keepPlanSignIn: true\n");
	fs.rmSync(folder, { recursive: true });
});
