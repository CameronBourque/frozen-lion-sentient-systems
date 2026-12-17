// Commands: docs/design/core/bridge-window/control/actions.md

import { command } from "./command.js";
import { applySetup } from "./setup.js";

export const setApiKey = command({ name: "api-key", when: applySetup.when });
