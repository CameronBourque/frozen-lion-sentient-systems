// Tests for bridge.ts.

import { afterEach, describe, expect, test, vi } from "vitest";
import { type BridgeRequest, connect, post } from "../src/bridge.js";

type Tauri = Parameters<typeof connect>[0] & object;

const ADDRESS = { port: 51234, token: "secret" };

// A Tauri API whose command answers known, and whose bridge-ready handler the
// test can call. calls records the order of the calls.
function fakeTauri(known: typeof ADDRESS | null) {
	const calls: string[] = [];
	let handler: ((event: { payload: typeof ADDRESS }) => void) | undefined;
	const unlisten = vi.fn(() => calls.push("unlisten"));
	const tauri = {
		core: {
			invoke: (command: string) => {
				calls.push(`invoke ${command}`);

				return Promise.resolve(known);
			},
		},
		event: {
			listen: (event: string, given: typeof handler) => {
				calls.push(`listen ${event}`);
				handler = given;

				return Promise.resolve(unlisten);
			},
		},
	} as unknown as Tauri;

	return { tauri, calls, unlisten, ready: () => handler?.({ payload: ADDRESS }) };
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("connect", () => {
	test("listens for bridge-ready before it asks for the address", async () => {
		const fake = fakeTauri(ADDRESS);

		await connect(fake.tauri);

		expect(fake.calls).toEqual(["listen bridge-ready", "invoke bridge_address", "unlisten"]);
	});

	test("waits for bridge-ready when the bridge isn't ready yet", async () => {
		const fake = fakeTauri(null);
		let connected = false;
		const connecting = connect(fake.tauri).then(() => {
			connected = true;
		});

		await vi.waitFor(() => expect(fake.calls).toContain("invoke bridge_address"));
		expect(connected).toBe(false);

		fake.ready();
		await connecting;

		expect(connected).toBe(true);
		expect(fake.unlisten).toHaveBeenCalledOnce();
	});

	test("sends each request to the bridge's port with its token", async () => {
		const fetch = vi.fn(() => Promise.resolve(new Response("{}")));

		vi.stubGlobal("fetch", fetch);

		const request = await connect(fakeTauri(ADDRESS).tauri);

		await request("/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });

		expect(fetch).toHaveBeenCalledOnce();

		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		const headers = new Headers(init.headers);

		expect(url).toBe("http://127.0.0.1:51234/start");
		expect(init.method).toBe("POST");
		expect(init.body).toBe("{}");
		expect(headers.get("Authorization")).toBe("Bearer secret");
		expect(headers.get("Content-Type")).toBe("application/json");
	});

	test("sends a request with no options", async () => {
		const fetch = vi.fn(() => Promise.resolve(new Response("{}")));

		vi.stubGlobal("fetch", fetch);

		const request = await connect(fakeTauri(ADDRESS).tauri);

		await request("/status");

		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];

		expect(url).toBe("http://127.0.0.1:51234/status");
		expect(new Headers(init.headers).get("Authorization")).toBe("Bearer secret");
	});
});

describe("post", () => {
	// A request function that answers with the response, or throws the error.
	const answering = (answer: Response | Error): BridgeRequest => vi.fn(() => answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer));

	test("posts to the path, and gives no errors for a call that acts", async () => {
		const request = answering(new Response("{}"));

		expect(await post(request, "/start")).toEqual([]);
		expect(request).toHaveBeenCalledWith("/start", { method: "POST" });
	});

	test("posts a body as JSON", async () => {
		const request = answering(new Response("{}"));

		expect(await post(request, "/limits", { turnsPerSession: 3, save: false })).toEqual([]);
		expect(request).toHaveBeenCalledWith("/limits", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{\"turnsPerSession\":3,\"save\":false}" });
	});

	test("gives the errors of a refused call", async () => {
		const refused = Response.json({ errors: ["A run plays"] }, { status: 400 });

		expect(await post(answering(refused), "/start")).toEqual(["A run plays"]);
	});

	test("names the status of an answer with no errors", async () => {
		expect(await post(answering(new Response("Bad gateway", { status: 502 })), "/stop")).toEqual(["The bridge answered 502 to POST /stop"]);
		expect(await post(answering(Response.json({}, { status: 500 })), "/stop")).toEqual(["The bridge answered 500 to POST /stop"]);
	});

	test("says the bridge can't be reached when the request fails", async () => {
		expect(await post(answering(new TypeError("Failed to fetch")), "/pause")).toEqual(["Can't reach the bridge: Failed to fetch"]);
	});
});
