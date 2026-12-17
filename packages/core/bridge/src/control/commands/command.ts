// Commands: docs/design/core/bridge-window/control/actions.md

import { z } from "zod";
import type { ControlParts } from "../control.js";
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
export interface Command<Name extends string = string, Input extends z.ZodType = z.ZodType, Reply = unknown> {
	name: Name;
	input: Input;
	when: When;
	run: (parts: ControlParts, input: z.infer<Input>) => Reply;
}

export interface Refused {
	ok: false;
	errors: string[];
}

// The reply comes once nothing can refuse; done settles when the command ends.
export interface Started<Done = void> {
	ok: true;
	done: Promise<Done>;
}

const RUN_PLAYS = "A run plays";

export const EVERY_PHASE: RunPhase[] = ["idle", "running", "paused", "stopping"];

export const ANY_TIME = { phases: EVERY_PHASE, whileLaunching: true } satisfies When;

export const WHILE_IDLE = { phases: ["idle"], reasons: { running: RUN_PLAYS, paused: RUN_PLAYS } } satisfies When;

export const NO_INPUT = z.strictObject({});

export const REASON_INPUT = z.strictObject({ reason: z.string() });

export type Ended<Reply> = Reply extends Started<infer Done> ? Done : Reply;

export const DONE = { ok: true } as const;

const isStarted = (reply: unknown): reply is Started<unknown> => typeof reply === "object" && reply !== null && "done" in reply;

export async function ended<Reply>(reply: Promise<Reply>): Promise<Ended<Reply>> {
	const replied = await reply;

	return (isStarted(replied) ? await replied.done : replied) as Ended<Reply>;
}

export const command = <const Name extends string, Input extends z.ZodType, Reply>(declared: Command<Name, Input, Reply>): Command<Name, Input, Reply> => declared;
