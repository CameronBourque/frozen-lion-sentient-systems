// Control API: docs/design/core/bridge-window/control/control-api/README.md

import type { CommandInput, CommandName } from "../../../bridge/src/control/commands/list.js";
import type { ReadInput, ReadName, ReadReply } from "../../../bridge/src/control/reads/list.js";

// As src-tauri's bridge.rs sends it.
interface Address {
	port: number;
	token: string;
}

// withGlobalTauri puts it on the window, so the page bundles no package.
interface Tauri {
	core: { invoke<T>(command: string): Promise<T> };
	event: { listen<T>(event: string, handler: (event: { payload: T }) => void): Promise<() => void> };
}

declare global {
	interface Window {
		__TAURI__: Tauri;
	}
}

export type BridgeRequest = (path: string, init?: RequestInit) => Promise<Response>;

interface Bridge {
	request: BridgeRequest;
	findAgain: () => Promise<void>;
}

// Listen before asking, so a READY line between the two isn't missed.
async function appAddress(tauri: Tauri): Promise<Address> {
	const ready = Promise.withResolvers<Address>();
	const unlisten = await tauri.event.listen<Address>("bridge-ready", (event) => ready.resolve(event.payload));
	const known = await tauri.core.invoke<Address | null>("bridge_address");

	if (known !== null) {
		ready.resolve(known);
	}

	const address = await ready.promise;

	unlisten();

	return address;
}

export async function connect(tauri: Tauri = window.__TAURI__): Promise<Bridge> {
	let address = await appAddress(tauri);

	return {
		request: (path, init = {}) => {
			const headers = new Headers(init.headers);

			headers.set("Authorization", `Bearer ${address.token}`);

			return fetch(`http://127.0.0.1:${address.port}${path}`, { ...init, headers });
		},
		findAgain: async () => {
			address = await appAddress(tauri);
		},
	};
}

// The quit goes through the app, which kills a bridge that hangs.
export async function quitApp(tauri: Tauri = window.__TAURI__): Promise<string[]> {
	try {
		await tauri.core.invoke<null>("quit_app");
	} catch (error) {
		return [`Couldn't quit: ${String(error)}`];
	}

	return [];
}

export interface Refusal {
	errors: string[];
	problems: Record<string, string>;
}

// Always gives a reason, so the page says why the command did nothing.
export async function call<Name extends CommandName>(request: BridgeRequest, name: Name, input: CommandInput<Name>): Promise<Refusal> {
	const path = `/${name}`;
	let response: Response;

	try {
		response = await request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
	} catch (error) {
		return { errors: [`Can't reach the bridge: ${(error as Error).message}`], problems: {} };
	}

	if (response.ok) {
		return { errors: [], problems: {} };
	}

	const reply = await response.json().catch(() => undefined) as { errors?: unknown; problems?: unknown } | undefined;
	const errors = Array.isArray(reply?.errors) ? reply.errors.map(String) : [`The bridge answered ${response.status} to POST ${path}`];
	const problems = typeof reply?.problems === "object" && reply.problems !== null ? reply.problems as Record<string, string> : {};

	return { errors, problems };
}

export type ReadResult<T> = { ok: true; value: T } | { ok: false; error: string };

// Trusts the bridge's shape, since both build from one source.
export async function readPath<T>(request: BridgeRequest, path: string): Promise<ReadResult<T>> {
	try {
		const response = await request(path);

		if (!response.ok) {
			return { ok: false, error: `The bridge answered ${response.status} to GET ${path}` };
		}

		return { ok: true, value: await response.json() as T };
	} catch (error) {
		return { ok: false, error: `Can't reach the bridge: ${(error as Error).message}` };
	}
}

// A field left out stays out of the query, as the read's input leaves it out.
export function read<Name extends ReadName>(request: BridgeRequest, name: Name, input: ReadInput<Name>): Promise<ReadResult<ReadReply<Name>>> {
	const fields = Object.entries(input as Record<string, string | undefined>).filter((field): field is [string, string] => field[1] !== undefined);
	const query = fields.length > 0 ? `?${new URLSearchParams(fields).toString()}` : "";

	return readPath<ReadReply<Name>>(request, `/${name}${query}`);
}
