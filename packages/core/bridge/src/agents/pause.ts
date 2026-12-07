// A run's pause: while it is paused, the agent loop starts no new step, and
// each turn's clock stands still. docs/design/agents/turn-loop/stopping.md has
// the design.

// wait resolves at once while the run plays, and otherwise once the run
// resumes or the signal aborts. onChange calls the listener on each pause and
// resume, and returns a call that stops it.
export interface RunPause {
	paused: () => boolean;
	wait: (signal: AbortSignal) => Promise<void>;
	onChange: (listener: (paused: boolean) => void) => () => void;
}

// The control layer holds the switch, and the agent loop only reads it.
export interface PauseSwitch extends RunPause {
	pause: () => void;
	resume: () => void;
}

export function runPause(): PauseSwitch {
	let paused = false;
	const listeners = new Set<(paused: boolean) => void>();

	// A pause while paused, or a resume while playing, changes nothing.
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

		// While paused, the only change is the resume.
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
