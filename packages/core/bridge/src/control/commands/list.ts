// Commands: docs/design/core/bridge-window/control/actions.md

import { setApiKey } from "./api-key.js";
import { connect } from "./connect.js";
import { setLimits } from "./limits.js";
import { toMainMenu } from "./main-menu.js";
import { pause } from "./pause.js";
import { quit } from "./quit.js";
import { resume } from "./resume.js";
import { applySetup } from "./setup.js";
import { signIn } from "./sign-in.js";
import { start } from "./start.js";
import { stop } from "./stop.js";
import { useConfigValue } from "./use-config-value.js";

export const COMMANDS = [connect, toMainMenu, start, stop, pause, resume, setLimits, useConfigValue, applySetup, setApiKey, signIn, quit] as const;
