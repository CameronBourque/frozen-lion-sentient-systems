// Connection: docs/design/core/bridge-window/control/session.md#connection

import type { ConnectionKind } from "../config.js";
import type { Logger } from "../log.js";
import type { Settings } from "../settings.js";
import type { ActionName, ControlResult } from "./actions.js";
import type { McpServer } from "./mcp-server.js";
import type { Connection, SessionStore } from "./session-store.js";

export interface ConnectionContext {
	store: SessionStore;
	server: Pick<McpServer, "start" | "close">;
	settings: Pick<Settings, "save">;
	logger: Pick<Logger, "info">;
}

export interface ConnectionCalls {
	connect: (kind: ConnectionKind, options: { save: boolean }) => ControlResult;
	toMainMenu: () => ControlResult;
}

const CONNECTION_LINES: Record<Connection, string> = {
	none: "Back at the Main menu. No agent plays the turns",
	agent: "The built-in agent plays the turns",
	mcp: "An MCP client plays the turns",
};

// Starts on the store's connection, the launch's, and saves nothing.
export function connectionCalls({ store, server, settings, logger }: ConnectionContext): ConnectionCalls {
	const choose = (name: ActionName, next: Connection, save?: () => void): ControlResult => {
		const action = store.status().actions[name];

		if (!action.acts) {
			return { ok: false, errors: [action.reason] };
		}

		const was = store.get().connection;

		if (was !== next) {
			logger.info("connection", CONNECTION_LINES[next], { connection: next });
			save?.();
			store.batch(() => {
				store.set({ connection: next });

				if (next === "mcp") {
					void server.start();
				} else if (was === "mcp") {
					void server.close();
				}
			});
		}

		return { ok: true };
	};

	const { connection } = store.get();

	if (connection !== "none") {
		logger.info("connection", CONNECTION_LINES[connection], { connection });
	}

	if (connection === "mcp") {
		void server.start();
	}

	return {
		connect: (kind, { save }) => choose("connect", kind, save ? () => settings.save("connection", kind) : undefined),
		toMainMenu: () => choose("main-menu", "none"),
	};
}
