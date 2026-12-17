// Reads: docs/design/core/bridge-window/control/README.md#reads

import { NO_INPUT } from "../commands/command.js";
import { read } from "./read.js";

export const setupOptions = read({ name: "setup-options", input: NO_INPUT, run: ({ setup }) => setup.setupOptions() });
