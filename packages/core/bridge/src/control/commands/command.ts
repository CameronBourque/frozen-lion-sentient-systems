// Commands: docs/design/core/bridge-window/control/actions.md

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

export interface Command<Name extends string = string> {
	name: Name;
	when: When;
}

const RUN_PLAYS = "A run plays";

export const EVERY_PHASE: RunPhase[] = ["idle", "running", "paused", "stopping"];

export const WHILE_IDLE = { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS } } satisfies When;

export const command = <const Name extends string>(declared: Command<Name>): Command<Name> => declared;
