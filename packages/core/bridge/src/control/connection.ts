// Connection: docs/design/core/bridge-window/control/session.md#connection

import type { Config, ConnectionKind } from "../config.js";
import { saveConnection } from "../load-config.js";
import type { Logger } from "../log.js";
import type { ActionName, ControlResult } from "./actions.js";
import type { McpServer } from "./mcp-server.js";
import type { Connection } from "./runs.js";
import type { SessionStore } from "./session-store.js";

export interface ConnectionContext {
	store: SessionStore;
	server: Pick<McpServer, "start" | "close">;
	config: Config;
	path: string;
	logger: Pick<Logger, "info" | "warn">;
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
export function connectionCalls({ store, server, config, path, logger }: ConnectionContext): ConnectionCalls {
	const saveChosen = (kind: ConnectionKind): void => {
		const error = saveConnection(path, kind);

		if (error === undefined) {
			config.connection = kind;
		} else {
			logger.warn("connection_warning", error);
		}
	};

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
		connect: (kind, { save }) => choose("connect", kind, save ? () => saveChosen(kind) : undefined),
		toMainMenu: () => choose("main-menu", "none"),
	};
}
