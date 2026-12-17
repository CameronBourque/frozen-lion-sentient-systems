// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import type { RunPhase } from "../session-store.js";

export interface When {
	phases: RunPhase[];
	reasons?: Partial<Record<RunPhase, string>>;
	whileLaunching?: true;
	agentOnly?: true;
	needsConnection?: true;
	notWhileChecking?: true;
	notWhileSigningIn?: true;
	needsSetup?: true;
	withinLimits?: true;
}

// Only the shape: the control layer checks the values.
export interface Command<Name extends string = string, Input extends z.ZodType = z.ZodType> {
	name: Name;
	input: Input;
	when: When;
}

const RUN_PLAYS = "A run plays";

export const EVERY_PHASE: RunPhase[] = ["idle", "running", "paused", "stopping"];

export const WHILE_IDLE = { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS } } satisfies When;

export const NO_INPUT = z.strictObject({});

export const REASON_INPUT = z.strictObject({ reason: z.string() });

export const command = <const Name extends string, Input extends z.ZodType>(declared: Command<Name, Input>): Command<Name, Input> => declared;
