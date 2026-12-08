// Serves the control layer on localhost for the bridge window, with --window.
// docs/design/core/bridge-window/control.md#control-api has the design.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { z } from "zod";
import { SPEND_LIMIT_NAMES } from "../../agents/spend.js";
import { describeIssues } from "../../errors.js";
import type { Logger, LogRecord } from "../../log.js";
import type { SetLimitsResult } from "../limits.js";
import type { Control, RunStatus } from "../runs.js";

// Loopback only, so no other machine can reach the bridge.
const CONTROL_HOST = "127.0.0.1";
// The page's origin in the Tauri app: the first on Windows, the second on the
// other systems.
const TAURI_ORIGINS = new Set(["http://tauri.localhost", "tauri://localhost"]);
const ALLOWED_HEADERS = "Authorization, Content-Type";
const ALLOWED_METHODS = "GET, POST";
// No body the window sends comes near this, so a larger one is refused unread.
const MAX_BODY_BYTES = 16 * 1024;

// The bodies only check their shape. The control layer checks the values, so
// a refused value gets the message the console and the config file get.
const NO_BODY = z.strictObject({});
const LIMITS_BODY = z.strictObject(Object.fromEntries(SPEND_LIMIT_NAMES.map((name) => [name, z.number().optional()])));
const TURNS_BODY = z.strictObject({ turns: z.number() });
const LIMIT_NAME_BODY = z.strictObject({ name: z.enum(["turns", ...SPEND_LIMIT_NAMES]) });

export type ControlCalls = Pick<Control, "status" | "onStatus" | "start" | "stop" | "pause" | "resume" | "quit" | "setLimits" | "setTurns" | "useConfigValue">;

export interface ControlHttp {
	ready: string;
	close: () => Promise<void>;
}

type Route = (body: unknown, res: ServerResponse) => void;

// What GET /events sends: each status change and each log record.
export type ControlEvent =
	| { type: "status"; status: RunStatus }
	| { type: "log"; record: LogRecord };

// Streams the events as server-sent events, one data line of JSON each. The
// first is the status now, so the page needs no GET /status before it. A
// client that disconnects stops getting them.
function streamEvents(control: ControlCalls, logger: Logger, res: ServerResponse): void {
	const send = (event: ControlEvent): void => {
		res.write(`data: ${JSON.stringify(event)}\n\n`);
	};

	res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
	send({ type: "status", status: control.status() });

	const stops = [
		control.onStatus((status) => send({ type: "status", status })),
		logger.onRecord((record) => send({ type: "log", record })),
	];

	res.once("close", () => stops.forEach((stop) => stop()));
}

// A command parses its body and calls the control layer, then replies with the
// status. A refused body or value gets 400 and the reasons. A start or a stop
// isn't waited for, so the reply shows the phase it began, and the events show
// the rest.
function command<T>(control: ControlCalls, schema: z.ZodType<T>, call: (body: T) => SetLimitsResult | void): Route {
	return (body, res) => {
		const parsed = schema.safeParse(body);

		if (!parsed.success) {
			sendJson(res, 400, { errors: describeIssues(parsed.error, "body") });

			return;
		}

		const result = call(parsed.data);

		if (result !== undefined && !result.ok) {
			sendJson(res, 400, { errors: result.errors });

			return;
		}

		sendJson(res, 200, control.status());
	};
}

// Each route by its method and path. A quit waits for its reply to go out,
// because the exit closes every connection.
function controlRoutes(control: ControlCalls, logger: Logger): Record<string, Route> {
	const quit = command(control, NO_BODY, () => {});

	return {
		"GET /status": (_body, res) => sendJson(res, 200, control.status()),
		"GET /events": (_body, res) => streamEvents(control, logger, res),
		"POST /start": command(control, NO_BODY, () => void control.start()),
		"POST /stop": command(control, NO_BODY, () => void control.stop("The window stopped the run")),
		"POST /pause": command(control, NO_BODY, () => control.pause()),
		"POST /resume": command(control, NO_BODY, () => control.resume()),
		"POST /limits": command(control, LIMITS_BODY, (limits) => control.setLimits(limits)),
		"POST /turns": command(control, TURNS_BODY, ({ turns }) => control.setTurns(turns)),
		"POST /use-config-value": command(control, LIMIT_NAME_BODY, ({ name }) => control.useConfigValue(name)),
		"POST /quit": (body, res) => {
			res.once("finish", () => void control.quit("The window quit the bridge"));
			quit(body, res);
		},
	};
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
	res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

type BodyResult =
	| { ok: true; value: unknown }
	| { ok: false; status: number; errors: string[] };

// Reads the JSON body. An empty body reads as no fields.
async function readBody(req: IncomingMessage): Promise<BodyResult> {
	const chunks: Buffer[] = [];
	let size = 0;

	for await (const chunk of req as AsyncIterable<Buffer>) {
		size += chunk.length;

		if (size > MAX_BODY_BYTES) {
			return { ok: false, status: 413, errors: [`The body is over ${MAX_BODY_BYTES} bytes`] };
		}

		chunks.push(chunk);
	}

	const text = Buffer.concat(chunks).toString("utf8");

	try {
		return { ok: true, value: text === "" ? {} : JSON.parse(text) as unknown };
	} catch (error) {
		return { ok: false, status: 400, errors: [`The body isn't JSON: ${(error as Error).message}`] };
	}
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
async function handle(req: IncomingMessage, res: ServerResponse, port: number, token: string, routes: Record<string, Route>): Promise<void> {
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

	const body = await readBody(req);

	if (body.ok) {
		route(body.value, res);
	} else {
		sendJson(res, body.status, { errors: body.errors });
	}
}

// Starts the server on a port the OS picks. ready is the line the app reads
// from stdout. If the server can't start, logs the error and returns
// undefined, since nothing else can drive the bridge.
export function startControlHttp(control: ControlCalls, logger: Logger, token = randomBytes(16).toString("hex")): Promise<ControlHttp | undefined> {
	const routes = controlRoutes(control, logger);
	let port = 0;
	const server = createServer((req, res) => void handle(req, res, port, token, routes));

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
