// Commands: docs/design/core/bridge-window/control/actions.md

import type { z } from "zod";
import { setApiKey } from "./api-key.js";
import type { Refused } from "./command.js";
import { connect } from "./connect.js";
import { setKeepSignIn } from "./keep-sign-in.js";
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

export const COMMANDS = [connect, toMainMenu, start, stop, pause, resume, setLimits, useConfigValue, applySetup, setApiKey, signIn, setKeepSignIn, quit] as const;

type Commands = (typeof COMMANDS)[number];

type Named<Name> = Extract<Commands, { name: Name }>;

export type CommandName = Commands["name"];

export type CommandInput<Name extends CommandName> = z.infer<Named<Name>["input"]>;

export type CommandReply<Name extends CommandName> = Awaited<ReturnType<Named<Name>["run"]>> | Refused;
