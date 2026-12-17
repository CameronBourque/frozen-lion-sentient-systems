// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import { ANY_TIME, DONE, command } from "./command.js";

export const setKeepSignIn = command({
	name: "keep-sign-in",
	input: z.strictObject({ keep: z.boolean() }),
	when: ANY_TIME,
	run: ({ signIn }, { keep }) => {
		signIn.setKeepSignIn(keep);

		return DONE;
	},
});
