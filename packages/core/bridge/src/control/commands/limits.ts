// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import { LIMIT_NAMES, type LimitName } from "../limits.js";
import { EVERY_PHASE, command } from "./command.js";

const LIMIT_FIELDS = Object.fromEntries(LIMIT_NAMES.map((name) => [name, z.number().optional()])) as Record<LimitName, z.ZodOptional<z.ZodNumber>>;

export const setLimits = command({
	name: "limits",
	input: z.strictObject({ ...LIMIT_FIELDS, save: z.boolean().optional() }),
	when: { phases: EVERY_PHASE, agentOnly: true },
	run: ({ limits }, { save = false, ...changes }) => limits.setLimits(changes, { save }),
});
