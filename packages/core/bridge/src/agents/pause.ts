// Run pause: docs/design/agents/turn-loop/stopping.md

export interface RunPause {
	paused: () => boolean;
	wait: (signal: AbortSignal) => Promise<void>;
	onChange: (listener: (paused: boolean) => void) => () => void;
}

export interface PauseSwitch extends RunPause {
	pause: () => void;
	resume: () => void;
}

export function runPause(): PauseSwitch {
	let paused = false;
	const listeners = new Set<(paused: boolean) => void>();

	const set = (next: boolean): void => {
		if (next !== paused) {
			paused = next;
			listeners.forEach((listener) => listener(paused));
		}
	};

	const onChange = (listener: (paused: boolean) => void): (() => void) => {
		listeners.add(listener);

		return () => listeners.delete(listener);
	};

	const wait = (signal: AbortSignal): Promise<void> => {
		if (!paused || signal.aborted) {
			return Promise.resolve();
		}

		return new Promise((resolve) => {
			const stopListening = onChange(() => done());

			function done(): void {
				stopListening();
				signal.removeEventListener("abort", done);
				resolve();
			}

			signal.addEventListener("abort", done, { once: true });
		});
	};

	return { paused: () => paused, wait, onChange, pause: () => set(true), resume: () => set(false) };
}
