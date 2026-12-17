// Control API: docs/design/core/bridge-window/control/control-api.md

import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { z } from "zod";
import { CONNECTION_KINDS, EFFORTS, PROVIDER_NAMES } from "../../config.js";
import { describeIssues } from "../../errors.js";
import type { Logger } from "../../log.js";
import { SIGN_IN_CHOICES } from "../../model/providers/provider.js";
import { RUN_MODE_NAMES } from "../../model/run-modes.js";
import type { SetupProblems } from "../../model/setup.js";
import type { Feed, FeedEvent } from "../feed.js";
import { FEED_LIST_NAMES, FEED_SIZE } from "../feed-lists.js";
import { LIMIT_NAMES, type LimitName } from "../limits.js";
import type { Control } from "../control.js";
import type { SessionStatus } from "../session-store.js";

// Loopback only, so no other machine can reach the bridge.
const CONTROL_HOST = "127.0.0.1";
const TAURI_ORIGINS = new Set(["http://tauri.localhost", "tauri://localhost"]);
const ALLOWED_HEADERS = "Authorization, Content-Type";
const ALLOWED_METHODS = "GET, POST";
const MAX_BODY_BYTES = 16 * 1024;

// Only the shape: the control layer checks the values.
const NO_BODY = z.strictObject({});
const LIMIT_FIELDS = Object.fromEntries(LIMIT_NAMES.map((name) => [name, z.number().optional()])) as Record<LimitName, z.ZodOptional<z.ZodNumber>>;
const LIMITS_BODY = z.strictObject({ ...LIMIT_FIELDS, save: z.boolean().optional() });
const LIMIT_NAME_BODY = z.strictObject({ name: z.enum(LIMIT_NAMES) });
const PICKED_QUERY = z.strictObject({ mode: z.enum(RUN_MODE_NAMES), provider: z.enum(PROVIDER_NAMES) });
const PROVIDER_QUERY = z.strictObject({ provider: z.enum(PROVIDER_NAMES) });
const LISTED_QUERY = PICKED_QUERY.extend({ signIn: z.enum(SIGN_IN_CHOICES).optional() });
// checkSetup refuses a blank provider or model with its field.
const SETUP_BODY = z.strictObject({
	mode: z.enum(RUN_MODE_NAMES),
	provider: z.union([z.literal(""), z.enum(PROVIDER_NAMES)]),
	id: z.string(),
	effort: z.union([z.literal(""), z.enum(EFFORTS)]),
	signIn: z.enum(SIGN_IN_CHOICES).optional(),
	save: z.boolean().optional(),
});
const API_KEY_BODY = z.strictObject({ provider: z.enum(PROVIDER_NAMES), key: z.string() });
const CONNECTION_BODY = z.strictObject({ kind: z.enum(CONNECTION_KINDS) });
const SIGN_IN_BODY = z.strictObject({ provider: z.enum(PROVIDER_NAMES) });
const KEEP_SIGN_IN_BODY = z.strictObject({ keep: z.boolean() });
const RECORDS_QUERY = z.strictObject({
	list: z.enum(FEED_LIST_NAMES),
	file: z.string(),
	offset: z.coerce.number().int().min(0),
	count: z.coerce.number().int().min(1).max(FEED_SIZE),
});

export type ControlCalls = Omit<Control, "ready" | "onEvent">;

export interface ControlHttp {
	ready: string;
	close: () => Promise<void>;
}

type Route = (input: unknown, res: ServerResponse) => Promise<void> | void;

type CallResult =
	| { ok: true }
	| { ok: false; errors: string[]; problems?: SetupProblems }
	| void;

export type ControlEvent =
	| { type: "status"; status: SessionStatus }
	| FeedEvent;

function streamEvents(control: ControlCalls, feed: Feed, res: ServerResponse): void {
	const send = (event: ControlEvent): void => {
		res.write(`data: ${JSON.stringify(event)}\n\n`);
	};

	res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
	send({ type: "status", status: control.status() });
	send({ type: "feed", ...feed.lists() });

	const stops = [
		control.onStatus((status) => send({ type: "status", status })),
		feed.listen(send),
	];

	res.once("close", () => stops.forEach((stop) => stop()));
}

function parseInput<T>(schema: z.ZodType<T>, input: unknown, whole: string, res: ServerResponse): T | undefined {
	const parsed = schema.safeParse(input);

	if (parsed.success) {
		return parsed.data;
	}

	sendJson(res, 400, { errors: describeIssues(parsed.error, whole) });

	return undefined;
}

function command<T>(control: ControlCalls, schema: z.ZodType<T>, call: (input: T) => CallResult | Promise<CallResult>): Route {
	return async (input, res) => {
		const parsed = parseInput(schema, input, "body", res);

		if (parsed === undefined) {
			return;
		}

		const result = await call(parsed);

		if (result !== undefined && !result.ok) {
			sendJson(res, 400, { errors: result.errors, problems: result.problems });

			return;
		}

		sendJson(res, 200, control.status());
	};
}

function read<T>(schema: z.ZodType<T>, call: (input: T) => unknown): Route {
	return async (input, res) => {
		const parsed = parseInput(schema, input, "query", res);

		if (parsed !== undefined) {
			sendJson(res, 200, await call(parsed));
		}
	};
}

// Waits only for a refusal, which comes before the browser.
async function startSignIn(control: ControlCalls, { provider }: z.infer<typeof SIGN_IN_BODY>): Promise<CallResult> {
	const signing = control.signIn(provider);

	return control.status().signIn.state === "waiting" ? undefined : signing;
}

function readRecords(feed: Feed): Route {
	return async (input, res) => {
		const parsed = parseInput(RECORDS_QUERY, input, "query", res);

		if (parsed === undefined) {
			return;
		}

		const { list, file, offset, count } = parsed;
		const result = await feed.page({ list, cursor: { file, offset }, count });

		sendJson(res, result.ok ? 200 : 400, result.ok ? result.page : { errors: result.errors });
	};
}

function controlRoutes(control: ControlCalls, feed: Feed): Record<string, Route> {
	const quit = command(control, NO_BODY, () => {});

	return {
		"GET /status": (_body, res) => sendJson(res, 200, control.status()),
		"GET /events": (_body, res) => streamEvents(control, feed, res),
		"GET /records": readRecords(feed),
		"GET /setup-options": read(NO_BODY, () => control.setupOptions()),
		"GET /api-key": read(PROVIDER_QUERY, ({ provider }) => ({ key: control.apiKey(provider) })),
		"GET /keep-sign-in": read(NO_BODY, () => ({ keep: control.keepSignIn() })),
		"GET /saved-setup": read(NO_BODY, () => control.savedSetup()),
		"GET /sign-in-options": read(PICKED_QUERY, (picked) => control.signInOptions(picked)),
		"GET /models": read(LISTED_QUERY, (listed) => control.modelOptions(listed)),
		"POST /setup": command(control, SETUP_BODY, ({ save = false, ...choice }) => control.applySetup(choice, { save })),
		"POST /api-key": command(control, API_KEY_BODY, ({ provider, key }) => control.setApiKey(provider, key)),
		"POST /connection": command(control, CONNECTION_BODY, ({ kind }) => control.connect(kind, { save: true })),
		"POST /main-menu": command(control, NO_BODY, () => control.toMainMenu()),
		"POST /sign-in": command(control, SIGN_IN_BODY, (body) => startSignIn(control, body)),
		"POST /keep-sign-in": command(control, KEEP_SIGN_IN_BODY, ({ keep }) => control.setKeepSignIn(keep)),
		"POST /start": command(control, NO_BODY, () => void control.start()),
		"POST /stop": command(control, NO_BODY, () => void control.stop("The window stopped the run")),
		"POST /pause": command(control, NO_BODY, () => control.pause()),
		"POST /resume": command(control, NO_BODY, () => control.resume()),
		"POST /limits": command(control, LIMITS_BODY, ({ save = false, ...limits }) => control.setLimits(limits, { save })),
		"POST /use-config-value": command(control, LIMIT_NAME_BODY, ({ name }) => control.useConfigValue(name)),
		"POST /quit": async (body, res) => {
			res.once("finish", () => void control.quit("The window quit the bridge"));
			await quit(body, res);
		},
	};
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
	res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

type BodyResult =
	| { ok: true; value: unknown }
	| { ok: false; status: number; errors: string[] };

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

function hasToken(req: IncomingMessage, token: string): boolean {
	const given = Buffer.from(req.headers.authorization ?? "");
	const expected = Buffer.from(`Bearer ${token}`);

	return given.length === expected.length && timingSafeEqual(given, expected);
}

function corsHeaders(origin: string): Record<string, string> {
	return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": ALLOWED_HEADERS, "Access-Control-Allow-Methods": ALLOWED_METHODS, Vary: "Origin" };
}

async function readInput(req: IncomingMessage, url: URL): Promise<BodyResult> {
	return req.method === "GET" ? { ok: true, value: Object.fromEntries(url.searchParams) } : readBody(req);
}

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

	const url = new URL(req.url ?? "/", `http://${CONTROL_HOST}`);
	const route = routes[`${req.method} ${url.pathname}`];

	if (route === undefined) {
		res.writeHead(404).end();

		return;
	}

	const input = await readInput(req, url);

	if (input.ok) {
		await route(input.value, res);
	} else {
		sendJson(res, input.status, { errors: input.errors });
	}
}

export function startControlHttp(control: ControlCalls, logger: Logger, feed: Feed, token = randomBytes(16).toString("hex")): Promise<ControlHttp | undefined> {
	const routes = controlRoutes(control, feed);
	let port = 0;
	const server = createServer((req, res) => void handle(req, res, port, token, routes).catch((error: unknown) => {
		logger.error("control_request_failed", `The control API couldn't answer ${req.method} ${req.url}: ${String(error)}`, { reason: String(error) });
		sendJson(res, 500, { errors: [String(error)] });
	}));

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
