// Serves the control layer on localhost for the bridge window, with --window.
// docs/design/core/bridge-window/control.md#control-api has the design.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Logger } from "../log.js";
import type { Control } from "./runs.js";

// Loopback only, so no other machine can reach the bridge.
const CONTROL_HOST = "127.0.0.1";
// The page's origin in the Tauri app: the first on Windows, the second on the
// other systems.
const TAURI_ORIGINS = new Set(["http://tauri.localhost", "tauri://localhost"]);
const ALLOWED_HEADERS = "Authorization, Content-Type";
const ALLOWED_METHODS = "GET, POST";

export interface ControlHttp {
	ready: string;
	close: () => Promise<void>;
}

type Route = (res: ServerResponse) => void;

// Each route by its method and path.
function controlRoutes(control: Pick<Control, "status">): Record<string, Route> {
	return {
		"GET /status": (res) => sendJson(res, 200, control.status()),
	};
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
	res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

// Compares in constant time, so the reply's timing gives no part of the token
// away.
function hasToken(req: IncomingMessage, token: string): boolean {
	const given = Buffer.from(req.headers.authorization ?? "");
	const expected = Buffer.from(`Bearer ${token}`);

	return given.length === expected.length && timingSafeEqual(given, expected);
}

// The CORS headers for an allowed Origin. A request with no Origin, such as
// one from a test or a script, needs none.
function corsHeaders(origin: string): Record<string, string> {
	return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": ALLOWED_HEADERS, "Access-Control-Allow-Methods": ALLOWED_METHODS, Vary: "Origin" };
}

// The Host check blocks DNS rebinding, and the Origin check blocks any page
// but the window's. A preflight carries no token, so it is answered before the
// token check.
function handle(req: IncomingMessage, res: ServerResponse, port: number, token: string, routes: Record<string, Route>): void {
	const { origin } = req.headers;

	if (req.headers.host !== `${CONTROL_HOST}:${port}` || (origin !== undefined && !TAURI_ORIGINS.has(origin))) {
		res.writeHead(403).end();

		return;
	}

	if (origin !== undefined) {
		Object.entries(corsHeaders(origin)).forEach(([name, value]) => res.setHeader(name, value));
	}

	if (req.method === "OPTIONS") {
		res.writeHead(204).end();

		return;
	}

	if (!hasToken(req, token)) {
		res.writeHead(401).end();

		return;
	}

	const route = routes[`${req.method} ${new URL(req.url ?? "/", `http://${CONTROL_HOST}`).pathname}`];

	if (route === undefined) {
		res.writeHead(404).end();

		return;
	}

	route(res);
}

// Starts the server on a port the OS picks. ready is the line the app reads
// from stdout. If the server can't start, logs the error and returns
// undefined, since nothing else can drive the bridge.
export function startControlHttp(control: Pick<Control, "status">, logger: Logger, token = randomBytes(16).toString("hex")): Promise<ControlHttp | undefined> {
	const routes = controlRoutes(control);
	let port = 0;
	const server = createServer((req, res) => handle(req, res, port, token, routes));

	return new Promise((resolve) => {
		server.once("error", (error) => {
			logger.error("control_failed", `Can't serve the control API for the bridge window: ${error.message}`, { reason: error.message });
			resolve(undefined);
		});
		server.listen(0, CONTROL_HOST, () => {
			port = (server.address() as AddressInfo).port;
			// The token stays out of the log, so a log can't call the bridge.
			logger.info("control_started", `Serving the control API on port ${port}`, { port });
			resolve({
				ready: `READY ${port} ${token}`,
				close: async () => {
					server.closeAllConnections();
					await new Promise((done) => server.close(done));
				},
			});
		});
	});
}
