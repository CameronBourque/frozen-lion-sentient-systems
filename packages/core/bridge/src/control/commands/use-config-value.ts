// Commands: docs/design/core/bridge-window/control/actions.md

import { command } from "./command.js";
import { setLimits } from "./limits.js";

export const useConfigValue = command({ name: "use-config-value", when: setLimits.when });
