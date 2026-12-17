// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import { EFFORTS, PROVIDER_NAMES } from "../../config.js";
import { SIGN_IN_CHOICES } from "../../model/providers/provider.js";
import { RUN_MODE_NAMES } from "../../model/run-modes.js";
import { WHILE_IDLE, command } from "./command.js";

export const applySetup = command({
	name: "setup",
	// checkSetup refuses a blank provider or model with its field.
	input: z.strictObject({
		mode: z.enum(RUN_MODE_NAMES),
		provider: z.union([z.literal(""), z.enum(PROVIDER_NAMES)]),
		id: z.string(),
		effort: z.union([z.literal(""), z.enum(EFFORTS)]),
		signIn: z.enum(SIGN_IN_CHOICES).optional(),
		save: z.boolean().optional(),
	}),
	when: { ...WHILE_IDLE, agentOnly: true, notWhileChecking: true, notWhileSigningIn: true },
	run: ({ setup }, { save = false, ...choice }) => setup.applySetup(choice, { save }),
});
