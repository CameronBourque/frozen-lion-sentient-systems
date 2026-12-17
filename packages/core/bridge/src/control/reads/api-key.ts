// Reads: docs/design/core/bridge-window/control/README.md#reads

import { z } from "zod";
import { PROVIDER_NAMES } from "../../config.js";
import { read } from "./read.js";

export const apiKey = read({
	name: "api-key",
	input: z.strictObject({ provider: z.enum(PROVIDER_NAMES) }),
	run: ({ setup }, { provider }) => ({ key: setup.apiKey(provider) }),
});
