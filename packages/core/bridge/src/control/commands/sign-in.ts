// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import { PROVIDER_NAMES } from "../../config.js";
import { WHILE_IDLE, command } from "./command.js";

export const signIn = command({
	name: "sign-in",
	input: z.strictObject({ provider: z.enum(PROVIDER_NAMES) }),
	when: { ...WHILE_IDLE, agentOnly: true, notWhileChecking: true, notWhileSigningIn: true },
	run: ({ signIn }, { provider }) => signIn.signIn(provider),
});
