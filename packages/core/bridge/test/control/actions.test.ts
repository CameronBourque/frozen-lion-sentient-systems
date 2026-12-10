// Tests for control/actions.ts: which calls act in each session, phase,
// setup, and sign-in, and the reason for each one that doesn't.

import { describe, expect, test } from "vitest";
import { type Action, type Actions, actionsFor } from "../../src/control/actions.js";
import type { RunPhase } from "../../src/control/runs.js";

const ACTS: Action = { acts: true };
const off = (reason: string): Action => ({ acts: false, reason });

// The actions of a ready session in each phase, with a setup applied.
const READY: Record<RunPhase, Actions> = {
	idle: { start: ACTS, stop: off("No run plays"), pause: off("No run plays"), resume: off("No run plays"), limits: ACTS, setup: ACTS, "sign-in": ACTS, quit: ACTS },
	running: { start: off("A run plays"), stop: ACTS, pause: ACTS, resume: off("The run isn't paused"), limits: ACTS, setup: off("A run plays"), "sign-in": off("A run plays"), quit: ACTS },
	paused: { start: off("A run plays"), stop: ACTS, pause: off("The run is paused"), resume: ACTS, limits: ACTS, setup: off("A run plays"), "sign-in": off("A run plays"), quit: ACTS },
	stopping: { start: off("The run is stopping"), stop: off("The run is stopping"), pause: off("The run is stopping"), resume: off("The run is stopping"), limits: ACTS, setup: off("The run is stopping"), "sign-in": off("The run is stopping"), quit: ACTS },
};

const PHASES = Object.keys(READY) as RunPhase[];

describe("a ready session", () => {
	test.each(PHASES)("in the %s phase", (phase) => {
		expect(actionsFor({ session: "ready", phase, setup: "applied", signIn: "none" })).toEqual(READY[phase]);
	});

	test("refuses a start with no setup, and acts as with one otherwise", () => {
		expect(actionsFor({ session: "ready", phase: "idle", setup: "none", signIn: "none" })).toEqual({ ...READY.idle, start: off("No setup is applied") });
	});

	test.each(["running", "paused", "stopping"] as const)("in the %s phase with no setup acts as with one", (phase) => {
		expect(actionsFor({ session: "ready", phase, setup: "none", signIn: "none" })).toEqual(READY[phase]);
	});

	test("refuses a start and a setup while a setup is checked", () => {
		const checking = off("A setup is being checked");

		expect(actionsFor({ session: "ready", phase: "idle", setup: "checking", signIn: "none" })).toEqual({ ...READY.idle, start: checking, setup: checking, "sign-in": checking });
	});

	test("refuses a setup and a second sign-in while a sign-in waits", () => {
		const waiting = off("A sign-in is waiting");

		expect(actionsFor({ session: "ready", phase: "idle", setup: "applied", signIn: "waiting" })).toEqual({ ...READY.idle, setup: waiting, "sign-in": waiting });
	});

	test("refuses only a start at a session limit, with the limit's reason", () => {
		const reached = "The session played its turn count of 2";

		expect(actionsFor({ session: "ready", phase: "idle", setup: "applied", signIn: "none", reached })).toEqual({ ...READY.idle, start: off(reached) });
		expect(actionsFor({ session: "ready", phase: "running", setup: "applied", signIn: "none", reached })).toEqual(READY.running);
	});
});

describe("a launching session", () => {
	test.each(PHASES)("in the %s phase acts only on a quit", (phase) => {
		const starting = off("The bridge is starting");

		expect(actionsFor({ session: "launching", phase, setup: "none", signIn: "none" })).toEqual({ start: starting, stop: starting, pause: starting, resume: starting, limits: starting, setup: starting, "sign-in": starting, quit: ACTS });
	});
});

describe("a quitting session", () => {
	test.each(PHASES)("in the %s phase acts on nothing", (phase) => {
		const quitting = off("The bridge is quitting");

		expect(actionsFor({ session: "quitting", phase, setup: "checking", signIn: "none" })).toEqual({ start: quitting, stop: quitting, pause: quitting, resume: quitting, limits: quitting, setup: quitting, "sign-in": quitting, quit: quitting });
	});
});
