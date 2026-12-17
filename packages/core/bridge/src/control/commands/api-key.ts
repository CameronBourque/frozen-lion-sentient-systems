// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import { PROVIDER_NAMES } from "../../config.js";
import { command } from "./command.js";
import { applySetup } from "./setup.js";

export const setApiKey = command({
	name: "api-key",
	input: z.strictObject({ provider: z.enum(PROVIDER_NAMES), key: z.string() }),
	when: applySetup.when,
	run: ({ setup }, { provider, key }) => setup.setApiKey(provider, key),
});
