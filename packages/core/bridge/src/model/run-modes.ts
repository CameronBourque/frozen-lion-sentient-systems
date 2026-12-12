// The run modes, and the label each one has in the menus, the log, and the
// bridge window. It imports nothing, so the window's page can bundle it.
// docs/design/core/run-modes/modes.md has the design.

// In the order the Run mode menu lists them.
export const RUN_MODES = [
	{ mode: "api-key", label: "API key" },
	{ mode: "subscription", label: "Subscription token" },
	{ mode: "agent-sdk", label: "Agent SDK" },
] as const;

export type RunModeRow = typeof RUN_MODES[number];

export type RunMode = RunModeRow["mode"];

export const RUN_MODE_NAMES = RUN_MODES.map(({ mode }) => mode);

export function runModeLabel(mode: RunMode): string {
	return (RUN_MODES.find((row) => row.mode === mode) as RunModeRow).label;
}
