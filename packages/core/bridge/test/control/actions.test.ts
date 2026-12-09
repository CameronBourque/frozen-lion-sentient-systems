// Tests for control/actions.ts: which calls act in each session and phase, and
// the reason for each one that doesn't.

import { describe, expect, test } from "vitest";
import { type Action, actionsFor } from "../../src/control/actions.js";
import type { RunPhase } from "../../src/control/runs.js";

const ACTS: Action = { acts: true };
const off = (reason: string): Action => ({ acts: false, reason });

// The actions of a ready session in each phase.
const READY: Record<RunPhase, ReturnType<typeof actionsFor>> = {
	setup: { start: ACTS, stop: off("No run plays"), pause: off("No run plays"), resume: off("No run plays"), limits: ACTS, quit: ACTS },
	idle: { start: ACTS, stop: off("No run plays"), pause: off("No run plays"), resume: off("No run plays"), limits: ACTS, quit: ACTS },
	running: { start: off("A run plays"), stop: ACTS, pause: ACTS, resume: off("The run isn't paused"), limits: ACTS, quit: ACTS },
	paused: { start: off("A run plays"), stop: ACTS, pause: off("The run is paused"), resume: ACTS, limits: ACTS, quit: ACTS },
	stopping: { start: off("The run is stopping"), stop: off("The run is stopping"), pause: off("The run is stopping"), resume: off("The run is stopping"), limits: ACTS, quit: ACTS },
};

const PHASES = Object.keys(READY) as RunPhase[];

describe("a ready session", () => {
	test.each(PHASES)("in the %s phase", (phase) => {
		expect(actionsFor("ready", phase)).toEqual(READY[phase]);
	});
});

describe("a launching session", () => {
	test.each(PHASES)("in the %s phase acts only on a quit", (phase) => {
		const starting = off("The bridge is starting");

		expect(actionsFor("launching", phase)).toEqual({ start: starting, stop: starting, pause: starting, resume: starting, limits: starting, quit: ACTS });
	});
});

describe("a quitting session", () => {
	test.each(PHASES)("in the %s phase acts on nothing", (phase) => {
		const quitting = off("The bridge is quitting");

		expect(actionsFor("quitting", phase)).toEqual({ start: quitting, stop: quitting, pause: quitting, resume: quitting, limits: quitting, quit: quitting });
	});
});
