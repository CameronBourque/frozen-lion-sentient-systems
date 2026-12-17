// Reads: docs/design/core/bridge-window/control/README.md#reads

import { z } from "zod";
import { SIGN_IN_CHOICES } from "../../model/providers/provider.js";
import { read } from "./read.js";
import { signInOptions } from "./sign-in-options.js";

export const modelOptions = read({
	name: "models",
	input: signInOptions.input.extend({ signIn: z.enum(SIGN_IN_CHOICES).optional() }),
	run: ({ setup }, listed) => setup.modelOptions(listed),
});
