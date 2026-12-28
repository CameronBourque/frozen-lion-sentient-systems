// Control API: docs/design/core/bridge-window/control/control-api/README.md

import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { z } from "zod";
import { describeIssues } from "../../errors.js";
import type { Logger } from "../../log.js";
import type { SetupProblems } from "../../model/setup.js";
import type { Feed, FeedEvent } from "../feed.js";
import { FEED_LIST_NAMES, FEED_SIZE } from "../views/feed-lists.js";
import type { Command, Refused } from "../commands/command.js";
import { COMMANDS } from "../commands/list.js";
import type { Control } from "../control.js";
import type { Read } from "../reads/read.js";
import { READS } from "../reads/list.js";
import type { SessionStatus } from "../session-store.js";

// Loopback only, so no other machine can reach the bridge.
const CONTROL_HOST = "127.0.0.1";
const TAURI_ORIGINS = new Set(["http://tauri.localhost", "tauri://localhost"]);
const ALLOWED_HEADERS = "Authorization, Content-Type";
const ALLOWED_METHODS = "GET, POST";
const MAX_BODY_BYTES = 16 * 1024;

const RECORDS_QUERY = z.strictObject({
	list: z.enum(FEED_LIST_NAMES),
	file: z.string(),
	offset: z.coerce.number().int().min(0),
	count: z.coerce.number().int().min(1).max(FEED_SIZE),
});

export type ControlCalls = Omit<Control, "ready" | "onEvent" | "isRunOn">;

export interface ControlHttp {
	ready: string;
	close: () => Promise<void>;
}

export type ControlEvent =
	| { type: "status"; status: SessionStatus }
	| FeedEvent;

type Send = (event: ControlEvent) => void;
type Stop = () => void;

type Answer =
	| { status: number; body?: unknown }
	| { first: () => ControlEvent[]; listen: (send: Send) => Stop[] };

type Route = (input: unknown) => Promise<Answer> | Answer;

type Reply = { ok: true } | (Refused & { problems?: SetupProblems });

function checked<T>(schema: z.ZodType<T>, input: unknown, whole: string, answer: (value: T) => Promise<Answer>): Promise<Answer> | Answer {
	const parsed = schema.safeParse(input);

	return parsed.success ? answer(parsed.data) : { status: 400, body: { errors: describeIssues(parsed.error, whole) } };
}

// The window quits through the app, which can kill a bridge that hangs.
const SERVED = COMMANDS.filter(({ name }) => name !== "quit") as Command[];

function serveCommand(control: ControlCalls, { name, input }: Command): Route {
	return (body) => checked(input, body, "body", async (parsed) => {
		const reply = await control.call(name as never, parsed as never) as Reply;

		return reply.ok ? { status: 200, body: control.status() } : { status: 400, body: { errors: reply.errors, problems: reply.problems } };
	});
}

function serveRead(control: ControlCalls, { name, input }: Read): Route {
	return (query) => checked(input, query, "query", async (parsed) => ({ status: 200, body: await control.read(name as never, parsed as never) }));
}

function readRecords(feed: Feed): Route {
	return (query) => checked(RECORDS_QUERY, query, "query", async ({ list, file, offset, count }) => {
		const result = await feed.page({ list, cursor: { file, offset }, count });

		return result.ok ? { status: 200, body: result.page } : { status: 400, body: { errors: result.errors } };
	});
}

function streamEvents(control: ControlCalls, feed: Feed): Answer {
	return {
		first: () => [{ type: "status", status: control.status() }, { type: "feed", ...feed.lists() }],
		listen: (send) => [control.onStatus((status) => send({ type: "status", status })), feed.listen(send)],
	};
}

function controlRoutes(control: ControlCalls, feed: Feed): Record<string, Route> {
	return {
		"GET /status": () => ({ status: 200, body: control.status() }),
		"GET /events": () => streamEvents(control, feed),
		"GET /records": readRecords(feed),
		...Object.fromEntries(READS.map((declared) => [`GET /${declared.name}`, serveRead(control, declared as Read)])),
		...Object.fromEntries(SERVED.map((declared) => [`POST /${declared.name}`, serveCommand(control, declared)])),
	};
}

const eventText = (event: ControlEvent): string => `data: ${JSON.stringify(event)}\n\n`;

function writeAnswer(res: ServerResponse, answer: Answer, headers: Record<string, string>, fail: (error: unknown) => void): void {
	if ("listen" in answer) {
		const opening = answer.first().map(eventText).join("");

		res.writeHead(200, { ...headers, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" }).write(opening);

		const stops = answer.listen((event) => {
			try {
				res.write(eventText(event));
			} catch (error) {
				fail(error);
			}
		});

		res.once("close", () => stops.forEach((stop) => stop()));

		return;
	}

	if (answer.body === undefined) {
		res.writeHead(answer.status, headers).end();

		return;
	}

	const text = JSON.stringify(answer.body);

	res.writeHead(answer.status, { ...headers, "Content-Type": "application/json" }).end(text);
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

function isAllowed({ headers: { host, origin } }: IncomingMessage, port: number): boolean {
	return host === `${CONTROL_HOST}:${port}` && (origin === undefined || TAURI_ORIGINS.has(origin));
}

function corsHeaders(req: IncomingMessage, port: number): Record<string, string> {
	const { origin } = req.headers;

	return origin === undefined || !isAllowed(req, port) ? {} : { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": ALLOWED_HEADERS, "Access-Control-Allow-Methods": ALLOWED_METHODS, Vary: "Origin" };
}

async function readInput(req: IncomingMessage, url: URL): Promise<BodyResult> {
	return req.method === "GET" ? { ok: true, value: Object.fromEntries(url.searchParams) } : readBody(req);
}

async function answerRequest(req: IncomingMessage, port: number, token: string, routes: Record<string, Route>): Promise<Answer> {
	if (!isAllowed(req, port)) {
		return { status: 403 };
	}

	if (req.method === "OPTIONS") {
		return { status: 204 };
	}

	if (!hasToken(req, token)) {
		return { status: 401 };
	}

	const url = new URL(req.url ?? "/", `http://${CONTROL_HOST}`);
	const route = routes[`${req.method} ${url.pathname}`];

	if (route === undefined) {
		return { status: 404 };
	}

	const input = await readInput(req, url);

	return input.ok ? route(input.value) : { status: input.status, body: { errors: input.errors } };
}

export function startControlHttp(control: ControlCalls, logger: Logger, feed: Feed, token = randomBytes(16).toString("hex")): Promise<ControlHttp | undefined> {
	const routes = controlRoutes(control, feed);
	let port = 0;
	const server = createServer((req, res) => {
		const headers = corsHeaders(req, port);

		const fail = (error: unknown): void => {
			logger.error("control_request_failed", `The control API couldn't answer ${req.method} ${req.url}: ${String(error)}`, { reason: String(error) });

			if (res.headersSent) {
				res.destroy();
			} else {
				writeAnswer(res, { status: 500, body: { errors: [String(error)] } }, headers, fail);
			}
		};

		void answerRequest(req, port, token, routes).then((answer) => writeAnswer(res, answer, headers, fail)).catch(fail);
	});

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
