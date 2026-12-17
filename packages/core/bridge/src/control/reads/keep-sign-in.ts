// Reads: docs/design/core/bridge-window/control/README.md#reads

import { NO_INPUT } from "../commands/command.js";
import { read } from "./read.js";

export const keepSignIn = read({ name: "keep-sign-in", input: NO_INPUT, run: ({ signIn }) => ({ keep: signIn.keepSignIn() }) });
