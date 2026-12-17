// Tests: docs/design/core/bridge-window/control/actions.md

import { type Mock, vi } from "vitest";
import type { CommandName } from "../../src/control/commands/list.js";
import type { Call } from "../../src/control/control.js";

export type FakeCall = Call & Mock<(name: CommandName, input: Record<string, unknown>) => Promise<unknown>>;

// Replies as the command's run would, and records each call.
export function fakeCall(reply: (name: CommandName, input: Record<string, unknown>) => unknown = () => ({ ok: true })): FakeCall {
	return vi.fn((name: CommandName, input: Record<string, unknown>) => Promise.resolve(reply(name, input))) as unknown as FakeCall;
}
