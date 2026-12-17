// Session and game link: docs/design/core/bridge-window/control/session.md

import type { TunerClient } from "../tuner/client.js";
import type { RunStatus } from "./runs.js";
import type { SessionStore } from "./session-store.js";

export interface SessionContext {
	store: SessionStore;
	client: Pick<TunerClient, "on" | "isConnected">;
}

export interface SessionCalls {
	ready: () => void;
	status: () => RunStatus;
	onStatus: (listener: (status: RunStatus) => void) => () => void;
}

export function sessionCalls({ store, client }: SessionContext): SessionCalls {
	store.set({ game: client.isConnected ? "connected" : "disconnected" });
	client.on("connected", () => store.set({ game: "connected" }));
	client.on("disconnected", () => store.set({ game: "disconnected" }));

	const ready = (): void => {
		if (store.get().session === "launching") {
			store.set({ session: "ready" });
		}
	};

	return { ready, status: () => store.status(), onStatus: store.listen };
}
