// Tests for control/sign-in.ts where npm run ask reaches it directly. The
// control layer's own sign-in is tested in runs.test.ts.

import { expect, test, vi } from "vitest";
import { signInToPlan } from "../../src/control/sign-in.js";
import { configWithKeys, realProviders } from "../model/fake-providers.js";

test("refuses a provider with no plan to sign in to, saving and logging nothing", async () => {
	const warn = vi.fn();
	const context = { config: configWithKeys({}), path: "unused.yaml", providers: realProviders(), logger: { warn } };

	expect(await signInToPlan(context, "google", true)).toEqual({ ok: false, errors: ["google has no plan to sign in to"] });
	expect(context.config.keepPlanSignIn).toBe("");
	expect(warn).not.toHaveBeenCalled();
});
