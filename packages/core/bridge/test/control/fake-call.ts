// Tests: docs/design/core/bridge-window/control/actions.md

import { type Mock, vi } from "vitest";
import type { CommandName } from "../../src/control/commands/list.js";
import type { Call, ReadCall } from "../../src/control/control.js";
import type { ReadName } from "../../src/control/reads/list.js";

export type FakeCall = Call & Mock<(name: CommandName, input: Record<string, unknown>) => Promise<unknown>>;

// Replies as the command's run would, and records each call.
export function fakeCall(reply: (name: CommandName, input: Record<string, unknown>) => unknown = () => ({ ok: true })): FakeCall {
	return vi.fn((name: CommandName, input: Record<string, unknown>) => Promise.resolve(reply(name, input))) as unknown as FakeCall;
}

export type FakeRead = ReadCall & Mock<(name: ReadName, input: Record<string, unknown>) => Promise<unknown>>;

// Answers each read with its value, and records each read.
export function fakeRead(answer: (name: ReadName, input: Record<string, unknown>) => unknown): FakeRead {
	return vi.fn((name: ReadName, input: Record<string, unknown>) => Promise.resolve(answer(name, input))) as unknown as FakeRead;
}
