// Reads: docs/design/core/bridge-window/control/README.md#reads

import { z } from "zod";
import { PROVIDER_NAMES } from "../../config.js";
import { RUN_MODE_NAMES } from "../../model/run-modes.js";
import { read } from "./read.js";

export const signInOptions = read({
	name: "sign-in-options",
	input: z.strictObject({ mode: z.enum(RUN_MODE_NAMES), provider: z.enum(PROVIDER_NAMES) }),
	run: ({ setup }, picked) => setup.signInOptions(picked),
});
