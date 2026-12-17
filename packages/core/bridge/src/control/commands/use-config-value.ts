// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import { LIMIT_NAMES } from "../limits.js";
import { command } from "./command.js";
import { setLimits } from "./limits.js";

export const useConfigValue = command({
	name: "use-config-value",
	input: z.strictObject({ name: z.enum(LIMIT_NAMES) }),
	when: setLimits.when,
	run: ({ limits }, { name }) => limits.useConfigValue(name),
});
