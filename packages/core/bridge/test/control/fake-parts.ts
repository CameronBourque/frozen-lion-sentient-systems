// Tests: docs/design/core/bridge-window/control/README.md#calls

import { type Mock, vi } from "vitest";
import type { ControlParts } from "../../src/control/control.js";

export const CHOICE = { mode: "api-key", provider: "openai", id: "model-a", effort: "low" } as const;

export type FakeParts = ControlParts & Record<string, Record<string, Mock>>;

// Each part's calls as spies, with replies that the declarations pass on.
export function fakeParts(): FakeParts {
	return {
		runs: { start: vi.fn(() => Promise.resolve()), stop: vi.fn(() => Promise.resolve()), pause: vi.fn(), resume: vi.fn(), quit: vi.fn(() => Promise.resolve()), onEvent: vi.fn(), isRunOn: vi.fn(() => false) },
		connection: { connect: vi.fn(() => ({ ok: true })), toMainMenu: vi.fn(() => ({ ok: true })) },
		limits: { setLimits: vi.fn(() => ({ ok: true })), useConfigValue: vi.fn(() => ({ ok: true })) },
		setup: {
			applySetup: vi.fn(() => Promise.resolve({ ok: true })),
			setApiKey: vi.fn(() => ({ ok: true })),
			setupOptions: vi.fn(() => []),
			signInOptions: vi.fn(() => Promise.resolve([])),
			apiKey: vi.fn(() => "sk-test"),
			savedSetup: vi.fn(() => CHOICE),
			modelOptions: vi.fn(() => Promise.resolve({ ok: false, error: "offline", warnings: [] })),
		},
		signIn: { signIn: vi.fn(() => ({ ok: true, done: Promise.resolve({ ok: true }) })), setKeepSignIn: vi.fn(), keepSignIn: vi.fn(() => true) },
	} as unknown as FakeParts;
}
