// Reads: docs/design/core/bridge-window/control/README.md#reads

import { NO_INPUT } from "../commands/command.js";
import { read } from "./read.js";

export const savedSetup = read({ name: "saved-setup", input: NO_INPUT, run: ({ setup }) => setup.savedSetup() });
