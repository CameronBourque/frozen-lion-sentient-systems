// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import { CONNECTION_KINDS } from "../../config.js";
import { WHILE_IDLE, command } from "./command.js";

export const connect = command({
	name: "connect",
	input: z.strictObject({ kind: z.enum(CONNECTION_KINDS) }),
	when: { ...WHILE_IDLE, notWhileChecking: true, notWhileSigningIn: true },
	run: ({ connection }, { kind }) => connection.connect(kind),
});
